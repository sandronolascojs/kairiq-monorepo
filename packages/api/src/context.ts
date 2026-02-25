/**
 * tRPC Context
 *
 * Created once per request. Receives pre-resolved session from server.
 */
import type { CacheManager } from "@kairiq-monorepo/cache";
import type { Database } from "@kairiq-monorepo/db";

export interface SessionUser {
	id: string;
	email: string;
	name: string | null;
	image: string | null;
}

export interface SessionData {
	session: {
		id: string;
		userId: string;
		expiresAt: Date;
	};
	user: SessionUser;
}

export type Session = SessionData | null;

export type CreateContextOptions = {
	db: Database;
	cache: CacheManager;
	session: Session;
};

export async function createContext({
	db,
	cache,
	session,
}: CreateContextOptions) {
	return {
		session,
		db,
		cache,
	};
}

export type Context = Awaited<ReturnType<typeof createContext>>;
