/**
 * Global Keywords Schema
 *
 * System-wide keyword pool — shared across all users.
 * No user ownership: anyone can browse, search, and favourite.
 * Metrics populated by the keyword scraper job (per country per store).
 *
 * Priority system:
 *   - search_count_30d: incremented on every on-demand search, decayed daily
 *   - favorite_count: maintained by favorite_keyword insert/delete
 *   - tracked_app_count: maintained by tracked_keyword insert/delete
 *   - refresh_priority: composite score computed at cron time
 *   - last_searched_at: when a user last searched this combo
 *
 * Indexes:
 *   - (keyword, country, store) — unique natural key
 *   - (refresh_priority DESC, metrics_updated_at ASC) — cron job ordering
 *   - (country) — filter by region
 *   - (store) — filter by platform
 *   - (popularity), (difficulty), (opportunity) — sort/filter by metric
 *   - (metrics_updated_at) — find stale keywords
 */
import { relations } from "drizzle-orm";
import {
	index,
	integer,
	jsonb,
	pgTable,
	real,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";

import { createdAt, id, updatedAt } from "../utils/columns";
import { storeEnum, trendDirectionEnum } from "../utils/enums";

// ─── Global Keyword ───────────────────────────────────────────────────────────

export const globalKeyword = pgTable(
	"global_keyword",
	{
		id: id(),
		keyword: text("keyword").notNull(),
		country: text("country").notNull().default("US"),
		store: storeEnum("store").notNull(),
		niche: text("niche").notNull(),

		// ── Keyword intelligence metrics (populated by scraper) ──
		popularity: integer("popularity"),
		difficulty: integer("difficulty"),
		opportunity: integer("opportunity"),
		autocompletePosition: integer("autocomplete_position"),
		titleMatchCount: integer("title_match_count"),
		searchResultsCount: integer("search_results_count"),
		metricsUpdatedAt: timestamp("metrics_updated_at", { mode: "date" }),

		// ── Trend (compared to prior snapshot) ──
		trendDirection: trendDirectionEnum("trend_direction").default("new"),
		popularityDelta: integer("popularity_delta"),

		// ── Top apps from last scrape ──
		topAppsJson: jsonb("top_apps_json"),

		// ── Priority scoring (drives cron refresh order) ──
		searchCount30d: integer("search_count_30d").notNull().default(0),
		favoriteCount: integer("favorite_count").notNull().default(0),
		trackedAppCount: integer("tracked_app_count").notNull().default(0),
		lastSearchedAt: timestamp("last_searched_at", { mode: "date" }),
		refreshPriority: real("refresh_priority").notNull().default(0),

		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	(t) => [
		uniqueIndex("global_keyword_keyword_country_store_idx").on(
			t.keyword,
			t.country,
			t.store,
		),
		// Primary cron query index: priority DESC, staleness ASC
		index("global_keyword_priority_staleness_idx").on(
			t.refreshPriority,
			t.metricsUpdatedAt,
		),
		index("global_keyword_country_idx").on(t.country),
		index("global_keyword_store_idx").on(t.store),
		index("global_keyword_popularity_idx").on(t.popularity),
		index("global_keyword_difficulty_idx").on(t.difficulty),
		index("global_keyword_opportunity_idx").on(t.opportunity),
		index("global_keyword_metrics_updated_at_idx").on(t.metricsUpdatedAt),
	],
);

// ─── Relations ────────────────────────────────────────────────────────────────

export const globalKeywordRelations = relations(globalKeyword, () => ({}));
