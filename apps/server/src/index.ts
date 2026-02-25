import { env } from "cloudflare:workers";
import { trpcServer } from "@hono/trpc-server";
import { appRouter, createContext } from "@kairiq-monorepo/api";
import { createAuth } from "@kairiq-monorepo/auth";
import { CacheManager } from "@kairiq-monorepo/cache";
import { createDb } from "@kairiq-monorepo/db";
import { Hono } from "hono";
import { cors } from "hono/cors";
import {
	handleQueue,
	handleScheduled,
	type KeywordScrapeMessage,
} from "./handlers";

export type { AppRouter } from "@kairiq-monorepo/api";

const app = new Hono();

app.use(
	"*",
	cors({
		origin: env.CORS_ORIGIN,
		allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
		allowHeaders: [
			"Content-Type",
			"Authorization",
			"Cookie",
			"X-Embed-Referrer",
		],
		credentials: true,
	}),
);

app.options("/api/auth/*", (c) => {
	const origin = c.req.header("Origin");
	const headers = new Headers();
	if (origin === env.CORS_ORIGIN) {
		headers.set("Access-Control-Allow-Origin", origin);
	}
	headers.set(
		"Access-Control-Allow-Methods",
		"GET, POST, PUT, DELETE, OPTIONS, PATCH",
	);
	headers.set(
		"Access-Control-Allow-Headers",
		"Content-Type, Authorization, Cookie",
	);
	headers.set("Access-Control-Allow-Credentials", "true");
	headers.set("Access-Control-Max-Age", "86400");
	return new Response(null, { status: 204, headers });
});

app.on(["POST", "GET"], "/api/auth/*", (c) => {
	const db = createDb(env.HYPERDRIVE.connectionString);
	const auth = createAuth({
		db,
		corsOrigin: env.CORS_ORIGIN,
		betterAuthSecret: env.BETTER_AUTH_SECRET,
		betterAuthUrl: env.BETTER_AUTH_URL,
	});
	return auth.handler(c.req.raw);
});

app.use(
	"/trpc/*",
	trpcServer({
		router: appRouter,
		createContext: async (_opts, c) => {
			const db = createDb(env.HYPERDRIVE.connectionString);
			const cache = new CacheManager(env.KV_CACHE);
			const auth = createAuth({
				db,
				corsOrigin: env.CORS_ORIGIN,
				betterAuthSecret: env.BETTER_AUTH_SECRET,
				betterAuthUrl: env.BETTER_AUTH_URL,
			});
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});
			return createContext({ db, cache, session });
		},
	}),
);

app.get("/", (c) => c.text("OK"));

export default {
	fetch: app.fetch,
	async scheduled(event: ScheduledEvent, env: Env) {
		await handleScheduled(event, env);
	},
	async queue(batch: MessageBatch<KeywordScrapeMessage>, env: Env) {
		await handleQueue(batch, env);
	},
};
