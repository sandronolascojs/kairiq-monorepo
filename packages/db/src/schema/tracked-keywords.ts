/**
 * Tracked Keywords Schema
 *
 * User's tracked keywords — linked to a tracked app.
 * Stores keyword intelligence metrics + trend data.
 *
 * Indexes:
 *   - (tracked_app_id, keyword, country, store) — unique per app per keyword per country per store
 *   - (user_id) — list user's keywords
 *   - (tracked_app_id) — list keywords for an app
 *   - (popularity), (difficulty) — sort/filter
 */
import { relations } from "drizzle-orm";
import {
	boolean,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";

import { createdAt, id, updatedAt } from "../utils/columns";
import { storeEnum, trendDirectionEnum } from "../utils/enums";
import { user } from "./auth";
import { trackedApp } from "./tracked-apps";

// ─── Tracked Keyword ──────────────────────────────────────────────────────────

export const trackedKeyword = pgTable(
	"tracked_keyword",
	{
		id: id(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		trackedAppId: text("tracked_app_id")
			.notNull()
			.references(() => trackedApp.id, { onDelete: "cascade" }),
		keyword: text("keyword").notNull(),
		country: text("country").notNull().default("US"),
		store: storeEnum("store").notNull(),
		isActive: boolean("is_active").notNull().default(true),

		// ── Keyword intelligence metrics (refreshed on each scrape) ──
		popularity: integer("popularity"),
		difficulty: integer("difficulty"),
		opportunity: integer("opportunity"),
		autocompletePosition: integer("autocomplete_position"),
		titleMatchCount: integer("title_match_count"),
		searchResultsCount: integer("search_results_count"),
		metricsUpdatedAt: timestamp("metrics_updated_at", { mode: "date" }),

		// ── Trend ──
		trendDirection: trendDirectionEnum("trend_direction").default("new"),
		popularityDelta: integer("popularity_delta"),
		difficultyDelta: integer("difficulty_delta"),
		opportunityDelta: integer("opportunity_delta"),

		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	(t) => [
		uniqueIndex("tracked_keyword_app_keyword_country_store_idx").on(
			t.trackedAppId,
			t.keyword,
			t.country,
			t.store,
		),
		index("tracked_keyword_user_id_idx").on(t.userId),
		index("tracked_keyword_tracked_app_id_idx").on(t.trackedAppId),
		index("tracked_keyword_popularity_idx").on(t.popularity),
		index("tracked_keyword_difficulty_idx").on(t.difficulty),
	],
);

// ─── Relations ────────────────────────────────────────────────────────────────

export const trackedKeywordRelations = relations(trackedKeyword, ({ one }) => ({
	user: one(user, {
		fields: [trackedKeyword.userId],
		references: [user.id],
	}),
	trackedApp: one(trackedApp, {
		fields: [trackedKeyword.trackedAppId],
		references: [trackedApp.id],
	}),
}));
