/**
 * App Store Search Snapshot Schema
 *
 * Records the organic search result snapshot for a keyword on a given day.
 * Multi-store: uses store enum.
 *
 * Indexes:
 *   - (keyword, country, store, store_app_id, scraped_at) — unique per snapshot
 *   - (keyword, country, store) — list snapshots for a keyword
 *   - (store_app_id) — find all keywords an app appears in
 *   - (scraped_at) — time-range queries
 */
import {
	index,
	integer,
	jsonb,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";

import { createdAt, id } from "../utils/columns";
import { scrapeSourceEnum, storeEnum } from "../utils/enums";

// ─── App Store Search Snapshot ────────────────────────────────────────────────

export const appStoreSearchSnapshot = pgTable(
	"app_store_search_snapshot",
	{
		id: id(),
		keyword: text("keyword").notNull(),
		country: text("country").notNull().default("US"),
		store: storeEnum("store").notNull(),
		storeAppId: text("store_app_id").notNull(), // the app we care about
		rankPosition: integer("rank_position"),
		totalResults: integer("total_results"),
		topAppsJson: jsonb("top_apps_json"),
		source: scrapeSourceEnum("source").notNull(),
		scrapedAt: timestamp("scraped_at", { mode: "date" }).defaultNow().notNull(),

		createdAt: createdAt(),
	},
	(t) => [
		uniqueIndex("app_store_search_snapshot_unique_idx").on(
			t.keyword,
			t.country,
			t.store,
			t.storeAppId,
			t.scrapedAt,
		),
		index("app_store_search_snapshot_keyword_country_store_idx").on(
			t.keyword,
			t.country,
			t.store,
		),
		index("app_store_search_snapshot_store_app_id_idx").on(t.storeAppId),
		index("app_store_search_snapshot_scraped_at_idx").on(t.scrapedAt),
	],
);
