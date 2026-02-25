/**
 * Search Cache Schema
 *
 * TTL-based cache for search results and API responses.
 * Used for on-demand keyword scraping (3-5h TTL).
 *
 * Indexes:
 *   - (cache_key) — unique lookup
 *   - (expires_at) — cleanup expired entries
 */
import {
	index,
	jsonb,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";

import { createdAt, id } from "../utils/columns";
import { storeEnum } from "../utils/enums";

// ─── Search Cache ─────────────────────────────────────────────────────────────

export const searchCache = pgTable(
	"search_cache",
	{
		id: id(),
		cacheKey: text("cache_key").notNull(),
		store: storeEnum("store").notNull(),
		data: jsonb("data").notNull(),
		expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),

		createdAt: createdAt(),
	},
	(t) => [
		uniqueIndex("search_cache_cache_key_store_idx").on(t.cacheKey, t.store),
		index("search_cache_expires_at_idx").on(t.expiresAt),
	],
);
