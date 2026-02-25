/**
 * App Reviews Schema
 *
 * Individual user reviews scraped from stores.
 * Deduplicated by (store_app_id, store, country, review_id).
 *
 * Indexes:
 *   - (store_app_id, store, country, review_id) — unique dedup key
 *   - (store_app_id) — list reviews for an app
 *   - (country) — filter by region
 *   - (review_date) — sort by date
 *   - (scraped_at) — track freshness
 */
import {
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";

import { createdAt, id } from "../utils/columns";
import { storeEnum } from "../utils/enums";

// ─── App Review ───────────────────────────────────────────────────────────────

export const appReview = pgTable(
	"app_review",
	{
		id: id(),
		storeAppId: text("store_app_id").notNull(),
		store: storeEnum("store").notNull(),
		country: text("country").notNull().default("US"),
		reviewId: text("review_id").notNull(), // store's own review ID
		title: text("title"),
		body: text("body"),
		rating: integer("rating"), // 1-5
		authorName: text("author_name"),
		reviewDate: timestamp("review_date", { mode: "date" }),
		appVersion: text("app_version"),
		scrapedAt: timestamp("scraped_at", { mode: "date" }).defaultNow().notNull(),

		createdAt: createdAt(),
	},
	(t) => [
		uniqueIndex("app_review_unique_idx").on(
			t.storeAppId,
			t.store,
			t.country,
			t.reviewId,
		),
		index("app_review_store_app_id_idx").on(t.storeAppId),
		index("app_review_country_idx").on(t.country),
		index("app_review_review_date_idx").on(t.reviewDate),
		index("app_review_scraped_at_idx").on(t.scrapedAt),
	],
);
