/**
 * Keyword Position History Schema
 *
 * Daily position snapshot for an app in a keyword's search results.
 * Enables "position over time" charts and competitor comparison.
 *
 * Separated from keyword_app_ranking because this tracks a SPECIFIC app
 * (user's tracked app) across time, while keyword_app_ranking stores ALL
 * apps found in a single scrape.
 *
 * Indexes:
 *   - (tracked_app_id, keyword, country, store, snapshot_date) — unique per day
 *   - (tracked_app_id) — all history for an app
 *   - (keyword, country, store) — all apps tracking this keyword
 *   - (snapshot_date) — time-range queries
 */
import { relations } from "drizzle-orm";
import {
	date,
	index,
	integer,
	pgTable,
	text,
	uniqueIndex,
} from "drizzle-orm/pg-core";

import { createdAt, id } from "../utils/columns";
import { rankChangeEnum, storeEnum } from "../utils/enums";
import { trackedApp } from "./tracked-apps";

// ─── Keyword Position History ─────────────────────────────────────────────────

export const keywordPositionHistory = pgTable(
	"keyword_position_history",
	{
		id: id(),
		trackedAppId: text("tracked_app_id")
			.notNull()
			.references(() => trackedApp.id, { onDelete: "cascade" }),
		keyword: text("keyword").notNull(),
		country: text("country").notNull(),
		store: storeEnum("store").notNull(),
		snapshotDate: date("snapshot_date", { mode: "string" }).notNull(), // YYYY-MM-DD
		position: integer("position"), // null = not found in results
		previousPosition: integer("previous_position"),
		positionChange: integer("position_change"), // positive = improved, negative = dropped
		changeType: rankChangeEnum("change_type"),
		totalResults: integer("total_results"),

		createdAt: createdAt(),
	},
	(t) => [
		uniqueIndex("keyword_position_history_unique_idx").on(
			t.trackedAppId,
			t.keyword,
			t.country,
			t.store,
			t.snapshotDate,
		),
		index("keyword_position_history_tracked_app_id_idx").on(t.trackedAppId),
		index("keyword_position_history_keyword_country_store_idx").on(
			t.keyword,
			t.country,
			t.store,
		),
		index("keyword_position_history_snapshot_date_idx").on(t.snapshotDate),
	],
);

// ─── Relations ────────────────────────────────────────────────────────────────

export const keywordPositionHistoryRelations = relations(
	keywordPositionHistory,
	({ one }) => ({
		trackedApp: one(trackedApp, {
			fields: [keywordPositionHistory.trackedAppId],
			references: [trackedApp.id],
		}),
	}),
);
