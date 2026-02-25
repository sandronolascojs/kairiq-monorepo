/**
 * Tracked Apps Schema
 *
 * User's own apps that they're tracking in the ASO tool.
 * Stores identity fields + cached store metadata (refreshed periodically).
 * Multi-store: uses store enum for APP_STORE / PLAY_STORE.
 *
 * Indexes:
 *   - (user_id) — list user's apps
 *   - (user_id, store_app_id, store) — unique per user per store
 *   - (store) — filter by platform
 */
import { relations } from "drizzle-orm";
import {
	boolean,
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

// ─── Tracked App ──────────────────────────────────────────────────────────────

export const trackedApp = pgTable(
	"tracked_app",
	{
		id: id(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		storeAppId: text("store_app_id").notNull(), // Apple trackId or Play Store package name
		store: storeEnum("store").notNull(),
		appName: text("app_name").notNull(),
		appStoreUrl: text("app_store_url").notNull(),
		iconUrl: text("icon_url").notNull(),
		developerName: text("developer_name").notNull(),
		category: text("category"),
		defaultCountry: text("default_country").notNull().default("US"),
		isArchived: boolean("is_archived").notNull().default(false),

		// ── Cached store metadata (refreshed periodically) ──
		bundleId: text("bundle_id"),
		description: text("description"),
		version: text("version"),
		releaseDate: timestamp("release_date", { mode: "date" }),
		currentVersionReleaseDate: timestamp("current_version_release_date", {
			mode: "date",
		}),
		releaseNotes: text("release_notes"),
		fileSizeBytes: text("file_size_bytes"),
		price: real("price"),
		formattedPrice: text("formatted_price"),
		contentAdvisoryRating: text("content_advisory_rating"),
		minimumOsVersion: text("minimum_os_version"),
		sellerName: text("seller_name"),
		sellerUrl: text("seller_url"),
		genres: text("genres").array(),
		languageCount: integer("language_count"),
		screenshotCount: integer("screenshot_count"),
		metadataRefreshedAt: timestamp("metadata_refreshed_at", { mode: "date" }),

		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	(t) => [
		index("tracked_app_user_id_idx").on(t.userId),
		index("tracked_app_store_idx").on(t.store),
		uniqueIndex("tracked_app_user_store_app_idx").on(
			t.userId,
			t.storeAppId,
			t.store,
		),
	],
);

// ─── Relations ────────────────────────────────────────────────────────────────

export const trackedAppRelations = relations(trackedApp, ({ one }) => ({
	user: one(user, {
		fields: [trackedApp.userId],
		references: [user.id],
	}),
}));
