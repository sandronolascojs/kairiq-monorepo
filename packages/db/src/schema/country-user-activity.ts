/**
 * Country User Activity Schema
 *
 * Tracks how many active users operate in each country.
 * Used by the priority scoring algorithm: countries with 0 users
 * get country_demand = 0, so those (keyword, country) pairs are
 * never queued — saves API calls and money.
 *
 * Updated by the auth system or a daily aggregation job that counts
 * distinct users per country from their tracked apps/keywords.
 *
 * Indexes:
 *   - (country) — unique lookup
 */
import { integer, pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";

import { createdAt, id, updatedAt } from "../utils/columns";

// ─── Country User Activity ────────────────────────────────────────────────────

export const countryUserActivity = pgTable(
	"country_user_activity",
	{
		id: id(),
		/** ISO 3166-1 alpha-2 country code (e.g., "US", "JP") */
		country: text("country").notNull(),
		/** Number of distinct active users who track keywords in this country */
		activeUserCount: integer("active_user_count").notNull().default(0),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	(t) => [
		uniqueIndex("country_user_activity_country_idx").on(t.country),
	],
);
