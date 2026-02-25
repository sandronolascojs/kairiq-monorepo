/**
 * Chart Snapshots Schema
 *
 * Daily overall chart position snapshots per app per chart type per country.
 * Includes key store metrics at snapshot time for rich history.
 *
 * Indexes:
 *   - (store_app_id, store, chart_type, country, checked_at) — unique per snapshot
 *   - (store_app_id) — all charts for an app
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
import { chartTypeEnum, storeEnum } from "../utils/enums";

// ─── Chart Snapshot ───────────────────────────────────────────────────────────

export const chartSnapshot = pgTable(
	"chart_snapshot",
	{
		id: id(),
		storeAppId: text("store_app_id").notNull(),
		store: storeEnum("store").notNull(),
		chartType: chartTypeEnum("chart_type").notNull(),
		country: text("country").notNull().default("US"),
		position: integer("position"),
		checkedAt: timestamp("checked_at", { mode: "date" }).defaultNow().notNull(),

		// ── Store data at snapshot time ──
		averageRating: real("average_rating"),
		ratingCount: integer("rating_count"),
		price: real("price"),
		version: text("version"),
		primaryGenre: text("primary_genre"),

		createdAt: createdAt(),
	},
	(t) => [
		uniqueIndex("chart_snapshot_unique_idx").on(
			t.storeAppId,
			t.store,
			t.chartType,
			t.country,
			t.checkedAt,
		),
		index("chart_snapshot_store_app_id_idx").on(t.storeAppId),
		index("chart_snapshot_checked_at_idx").on(t.checkedAt),
	],
);

// ─── Category Chart Snapshot ──────────────────────────────────────────────────

export const categoryChartSnapshot = pgTable(
	"category_chart_snapshot",
	{
		id: id(),
		storeAppId: text("store_app_id").notNull(),
		store: storeEnum("store").notNull(),
		chartType: chartTypeEnum("chart_type").notNull(),
		country: text("country").notNull().default("US"),
		categoryId: text("category_id").notNull(), // Apple genre ID or "all"
		categoryName: text("category_name"),
		position: integer("position"),
		topAppsJson: text("top_apps_json"), // JSON string — top 100
		scrapedAt: timestamp("scraped_at", { mode: "date" }).defaultNow().notNull(),

		createdAt: createdAt(),
	},
	(t) => [
		uniqueIndex("category_chart_snapshot_unique_idx").on(
			t.storeAppId,
			t.store,
			t.chartType,
			t.country,
			t.categoryId,
			t.scrapedAt,
		),
		index("category_chart_snapshot_store_app_id_idx").on(t.storeAppId),
		index("category_chart_snapshot_chart_country_category_idx").on(
			t.chartType,
			t.country,
			t.categoryId,
		),
		index("category_chart_snapshot_scraped_at_idx").on(t.scrapedAt),
	],
);
