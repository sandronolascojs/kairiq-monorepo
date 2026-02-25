/**
 * Favorite Keywords Schema
 *
 * Per-user saved/bookmarked keywords from the global keyword explorer.
 * Linked to global_keyword for metrics, but keyword+country+store is the natural key.
 *
 * Indexes:
 *   - (user_id, keyword, country, store) — unique per user
 *   - (user_id) — list user's favorites
 *   - (global_keyword_id) — join to global metrics
 */
import { relations } from "drizzle-orm";
import { index, pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";

import { createdAt, id } from "../utils/columns";
import { storeEnum } from "../utils/enums";
import { user } from "./auth";
import { globalKeyword } from "./global-keywords";

// ─── Favorite Keyword ─────────────────────────────────────────────────────────

export const favoriteKeyword = pgTable(
	"favorite_keyword",
	{
		id: id(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		keyword: text("keyword").notNull(),
		country: text("country").notNull().default("US"),
		store: storeEnum("store").notNull(),
		globalKeywordId: text("global_keyword_id").references(
			() => globalKeyword.id,
			{ onDelete: "set null" },
		),

		createdAt: createdAt(),
	},
	(t) => [
		uniqueIndex("favorite_keyword_user_keyword_country_store_idx").on(
			t.userId,
			t.keyword,
			t.country,
			t.store,
		),
		index("favorite_keyword_user_id_idx").on(t.userId),
		index("favorite_keyword_global_keyword_id_idx").on(t.globalKeywordId),
	],
);

// ─── Relations ────────────────────────────────────────────────────────────────

export const favoriteKeywordRelations = relations(
	favoriteKeyword,
	({ one }) => ({
		user: one(user, {
			fields: [favoriteKeyword.userId],
			references: [user.id],
		}),
		globalKeyword: one(globalKeyword, {
			fields: [favoriteKeyword.globalKeywordId],
			references: [globalKeyword.id],
		}),
	}),
);
