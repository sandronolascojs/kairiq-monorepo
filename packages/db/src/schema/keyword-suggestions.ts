/**
 * Keyword Suggestions Schema
 *
 * Suggested keywords for a tracked app — discovered via competitor analysis,
 * autocomplete, or manual input. Includes quality metrics for ranking.
 *
 * Indexes:
 *   - (tracked_app_id, keyword, country, store) — unique per suggestion
 *   - (tracked_app_id) — list suggestions for an app
 *   - (opportunity) — sort by best opportunity
 */
import { relations } from "drizzle-orm";
import {
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";

import { createdAt, id } from "../utils/columns";
import { storeEnum, suggestionSourceEnum } from "../utils/enums";
import { trackedApp } from "./tracked-apps";

// ─── Keyword Suggestion ───────────────────────────────────────────────────────

export const keywordSuggestion = pgTable(
	"keyword_suggestion",
	{
		id: id(),
		trackedAppId: text("tracked_app_id")
			.notNull()
			.references(() => trackedApp.id, { onDelete: "cascade" }),
		keyword: text("keyword").notNull(),
		country: text("country").notNull().default("US"),
		store: storeEnum("store").notNull(),
		source: suggestionSourceEnum("source").notNull(),
		sourceAppId: text("source_app_id"), // competitor app that inspired the suggestion

		// ── Quality metrics ──
		popularity: integer("popularity"),
		difficulty: integer("difficulty"),
		opportunity: integer("opportunity"),
		resultsCount: integer("results_count"),
		metricsUpdatedAt: timestamp("metrics_updated_at", { mode: "date" }),

		createdAt: createdAt(),
	},
	(t) => [
		uniqueIndex("keyword_suggestion_app_keyword_country_store_idx").on(
			t.trackedAppId,
			t.keyword,
			t.country,
			t.store,
		),
		index("keyword_suggestion_tracked_app_id_idx").on(t.trackedAppId),
		index("keyword_suggestion_opportunity_idx").on(t.opportunity),
	],
);

// ─── Relations ────────────────────────────────────────────────────────────────

export const keywordSuggestionRelations = relations(
	keywordSuggestion,
	({ one }) => ({
		trackedApp: one(trackedApp, {
			fields: [keywordSuggestion.trackedAppId],
			references: [trackedApp.id],
		}),
	}),
);
