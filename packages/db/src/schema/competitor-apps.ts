/**
 * Competitor Apps Schema
 *
 * Apps that a user marks as competitors for comparison.
 * Stores cached store metadata for display + comparison features.
 *
 * Indexes:
 *   - (user_id, store_app_id, store) — unique per user per store
 *   - (user_id) — list user's competitors
 */
import { relations } from "drizzle-orm";
import {
	index,
	integer,
	pgTable,
	real,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";

import { createdAt, id, updatedAt } from "../utils/columns";
import { storeEnum } from "../utils/enums";
import { user } from "./auth";

// ─── Competitor App ───────────────────────────────────────────────────────────

export const competitorApp = pgTable(
	"competitor_app",
	{
		id: id(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		storeAppId: text("store_app_id").notNull(),
		store: storeEnum("store").notNull(),
		appName: text("app_name").notNull(),
		appStoreUrl: text("app_store_url").notNull(),
		iconUrl: text("icon_url").notNull(),
		developerName: text("developer_name").notNull(),
		category: text("category"),
		country: text("country").notNull().default("US"),

		// ── Cached store metadata ──
		bundleId: text("bundle_id"),
		description: text("description"),
		version: text("version"),
		releaseDate: timestamp("release_date", { mode: "date" }),
		currentVersionReleaseDate: timestamp("current_version_release_date", {
			mode: "date",
		}),
		price: real("price"),
		formattedPrice: text("formatted_price"),
		averageRating: real("average_rating"),
		ratingCount: integer("rating_count"),
		contentAdvisoryRating: text("content_advisory_rating"),
		minimumOsVersion: text("minimum_os_version"),
		fileSizeBytes: text("file_size_bytes"),
		sellerName: text("seller_name"),
		genres: text("genres").array(),
		metadataRefreshedAt: timestamp("metadata_refreshed_at", { mode: "date" }),

		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	(t) => [
		uniqueIndex("competitor_app_user_store_app_idx").on(
			t.userId,
			t.storeAppId,
			t.store,
		),
		index("competitor_app_user_id_idx").on(t.userId),
	],
);

// ─── Relations ────────────────────────────────────────────────────────────────

export const competitorAppRelations = relations(competitorApp, ({ one }) => ({
	user: one(user, {
		fields: [competitorApp.userId],
		references: [user.id],
	}),
}));
