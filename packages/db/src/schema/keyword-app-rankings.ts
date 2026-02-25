/**
 * Keyword App Rankings Schema
 *
 * Per-keyword, per-country, per-store, per-app ranking data.
 * Populated by the search results scraper (up to 200 apps per keyword).
 *
 * Enables: "which keywords does app X appear in, at what rank?"
 * Also enables: position history tracking (daily snapshots via scraped_at).
 *
 * Indexes:
 *   - (keyword, country, store, store_app_id, scraped_at) — unique per scrape day
 *   - (keyword, country, store) — list apps for a keyword
 *   - (store_app_id) — find all keywords an app appears in
 *   - (keyword, country, store, position) — rank-sorted queries
 *   - (scraped_at) — time-range cleanup
 */
import {
	index,
	integer,
	pgTable,
	real,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";

import { createdAt, id } from "../utils/columns";
import { storeEnum } from "../utils/enums";

// ─── Keyword App Ranking ──────────────────────────────────────────────────────

export const keywordAppRanking = pgTable(
	"keyword_app_ranking",
	{
		id: id(),
		keyword: text("keyword").notNull(),
		country: text("country").notNull(),
		store: storeEnum("store").notNull(),
		storeAppId: text("store_app_id").notNull(),
		appName: text("app_name").notNull(),
		developerName: text("developer_name"),
		position: integer("position").notNull(),
		iconUrl: text("icon_url"),
		averageRating: real("average_rating"),
		ratingCount: integer("rating_count"),
		price: real("price"),
		scrapedAt: timestamp("scraped_at", { mode: "date" }).defaultNow().notNull(),

		createdAt: createdAt(),
	},
	(t) => [
		uniqueIndex("keyword_app_ranking_unique_idx").on(
			t.keyword,
			t.country,
			t.store,
			t.storeAppId,
			t.scrapedAt,
		),
		index("keyword_app_ranking_keyword_country_store_idx").on(
			t.keyword,
			t.country,
			t.store,
		),
		index("keyword_app_ranking_store_app_id_idx").on(t.storeAppId),
		index("keyword_app_ranking_position_idx").on(
			t.keyword,
			t.country,
			t.store,
			t.position,
		),
		index("keyword_app_ranking_scraped_at_idx").on(t.scrapedAt),
	],
);
