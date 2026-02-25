import type { Database } from "@kairiq-monorepo/db";
import * as schema from "@kairiq-monorepo/db/schema/auth";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

export interface AuthConfig {
	db: Database;
	corsOrigin: string;
	betterAuthSecret: string;
	betterAuthUrl: string;
}

export function createAuth(config: AuthConfig) {
	const isDev = config.betterAuthUrl.includes("localhost");

	const trustedOrigins = isDev
		? [config.corsOrigin, "http://localhost:3000", "http://localhost:3001"]
		: [config.corsOrigin];

	return betterAuth({
		database: drizzleAdapter(config.db, {
			provider: "pg",
			schema: schema,
		}),
		trustedOrigins,
		emailAndPassword: {
			enabled: true,
		},
		secret: config.betterAuthSecret,
		baseURL: config.betterAuthUrl,
	});
}

export type Auth = ReturnType<typeof createAuth>;
export type Session = Awaited<ReturnType<Auth["api"]["getSession"]>>;
