import alchemy from "alchemy";
import {
	Hyperdrive,
	KVNamespace,
	Nextjs,
	Queue,
	Worker,
} from "alchemy/cloudflare";
import { config } from "dotenv";

config({ path: "./.env" });
config({ path: "../../apps/web/.env" });
config({ path: "../../apps/server/.env" });

const app = await alchemy("kairiq-monorepo");

// ─── Hyperdrive (Postgres connection pooling + caching) ──────────────────────

const hyperdrive = await Hyperdrive("kairiq-hyperdrive", {
	origin: alchemy.secret.env.DATABASE_URL!,
});

// ─── Queues ───────────────────────────────────────────────────────────────────

// ─── KV Namespace (Edge cache) ────────────────────────────────────────────────

export const kvCache = await KVNamespace("kairiq-cache", {});

// ─── Queues ───────────────────────────────────────────────────────────────────

/** Dead-letter queue for keyword scrape jobs that permanently fail */
const kairiqKeywordScrapeDlq = await Queue("kairiq-keyword-scrape-dlq", {
	settings: {
		messageRetentionPeriod: 60 * 60 * 24 * 14, // 14 days
	},
});

/** Main queue for keyword scrape jobs (keyword + country + store pairs) */
const kairiqKeywordScrapeQueue = await Queue("kairiq-keyword-scrape-queue", {
	dlq: kairiqKeywordScrapeDlq,
	settings: {
		messageRetentionPeriod: 60 * 60 * 24 * 7, // 7 days
	},
});

// ─── Web (Next.js) ────────────────────────────────────────────────────────────

export const web = await Nextjs("web", {
	cwd: "../../apps/web",
	bindings: {
		NEXT_PUBLIC_SERVER_URL: alchemy.env.NEXT_PUBLIC_SERVER_URL!,
	},
	dev: {
		domain: "localhost:3001",
		env: {
			PORT: "3001",
		},
	},
});

// ─── Server (Hono API + Cron + Queue Consumer) ───────────────────────────────

export const server = await Worker("server", {
	cwd: "../../apps/server",
	entrypoint: "src/index.ts",
	compatibility: "node",
	compatibilityFlags: ["no_handle_cross_request_promise_resolution", "nodejs_compat"],
	bindings: {
		DATABASE_URL: alchemy.secret.env.DATABASE_URL!,
		CORS_ORIGIN: alchemy.env.CORS_ORIGIN!,
		BETTER_AUTH_SECRET: alchemy.secret.env.BETTER_AUTH_SECRET!,
		BETTER_AUTH_URL: alchemy.env.BETTER_AUTH_URL!,
		// Hyperdrive connection pooling — provides env.HYPERDRIVE.connectionString
		HYPERDRIVE: hyperdrive,
		// KV edge cache — provides env.KV_CACHE for CacheManager
		KV_CACHE: kvCache,
		// Queue producer binding — allows sending messages to the scrape queue
		KAIRIQ_KEYWORD_SCRAPE_QUEUE: kairiqKeywordScrapeQueue,
	},
	// Daily cron — priority-based keyword refresh at 2 AM UTC
	crons: ["0 2 * * *"],
	// Queue consumer — self-throttling keyword scrape processor
	eventSources: [
		{
			queue: kairiqKeywordScrapeQueue,
			settings: {
				batchSize: 5,
				maxConcurrency: 1,
				maxRetries: 10,
				retryDelay: 300,
				deadLetterQueue: kairiqKeywordScrapeDlq,
			},
		},
	],
	dev: {
		port: 3000,
	},
});

console.log(`Web    -> ${web.url}`);
console.log(`Server -> ${server.url}`);

await app.finalize();
