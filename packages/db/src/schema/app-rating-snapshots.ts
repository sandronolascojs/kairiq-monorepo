/**
 * App Rating Snapshots Schema
 *
 * Historical rating/review count snapshots for apps.
 * Used for rating trend charts and version-over-version comparison.
 *
 * Indexes:
 *   - (store_app_id, store, country, checked_at) — unique per snapshot
 *   - (store_app_id) — all rating history for an app
 *   - (checked_at) — time-range queries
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

// ─── App Rating Snapshot ──────────────────────────────────────────────────────

export const appRatingSnapshot = pgTable(
	"app_rating_snapshot",
	{
		id: id(),
		storeAppId: text("store_app_id").notNull(),
		store: storeEnum("store").notNull(),
		country: text("country").notNull().default("US"),
		averageRating: real("average_rating"),
		ratingCount: integer("rating_count"),
		currentVersionRating: real("current_version_rating"),
		currentVersionRatingCount: integer("current_version_rating_count"),
		stars1: integer("stars_1"),
		stars2: integer("stars_2"),
		stars3: integer("stars_3"),
		stars4: integer("stars_4"),
		stars5: integer("stars_5"),
		version: text("version"),
		checkedAt: timestamp("checked_at", { mode: "date" }).defaultNow().notNull(),

		createdAt: createdAt(),
	},
	(t) => [
		uniqueIndex("app_rating_snapshot_unique_idx").on(
			t.storeAppId,
			t.store,
			t.country,
			t.checkedAt,
		),
		index("app_rating_snapshot_store_app_id_idx").on(t.storeAppId),
		index("app_rating_snapshot_checked_at_idx").on(t.checkedAt),
	],
);
