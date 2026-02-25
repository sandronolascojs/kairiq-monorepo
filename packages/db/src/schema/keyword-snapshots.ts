/**
 * Keyword Snapshots Schema
 *
 * Point-in-time snapshot of keyword metrics + rank position.
 * Used for trend calculation and historical graphs.
 *
 * Indexes:
 *   - (tracked_keyword_id, checked_at) — unique per snapshot point
 *   - (tracked_keyword_id) — list snapshots for a keyword
 *   - (checked_at) — time-range queries
 */
import { relations } from "drizzle-orm";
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
import { rankChangeEnum, scrapeSourceEnum } from "../utils/enums";
import { trackedKeyword } from "./tracked-keywords";

// ─── Keyword Snapshot ─────────────────────────────────────────────────────────

export const keywordSnapshot = pgTable(
	"keyword_snapshot",
	{
		id: id(),
		trackedKeywordId: text("tracked_keyword_id")
			.notNull()
			.references(() => trackedKeyword.id, { onDelete: "cascade" }),
		checkedAt: timestamp("checked_at", { mode: "date" }).defaultNow().notNull(),
		rankPosition: integer("rank_position"),
		previousRank: integer("previous_rank"),
		rankChange: rankChangeEnum("rank_change"),
		resultsCount: integer("results_count").notNull().default(0),
		topAppsJson: jsonb("top_apps_json"), // TopAppSummary[]
		source: scrapeSourceEnum("source").notNull(),

		// ── Metrics at this point in time ──
		popularity: integer("popularity"),
		difficulty: integer("difficulty"),
		opportunity: integer("opportunity"),

		createdAt: createdAt(),
	},
	(t) => [
		uniqueIndex("keyword_snapshot_keyword_checked_idx").on(
			t.trackedKeywordId,
			t.checkedAt,
		),
		index("keyword_snapshot_tracked_keyword_id_idx").on(t.trackedKeywordId),
		index("keyword_snapshot_checked_at_idx").on(t.checkedAt),
	],
);

// ─── Relations ────────────────────────────────────────────────────────────────

export const keywordSnapshotRelations = relations(
	keywordSnapshot,
	({ one }) => ({
		trackedKeyword: one(trackedKeyword, {
			fields: [keywordSnapshot.trackedKeywordId],
			references: [trackedKeyword.id],
		}),
	}),
);
