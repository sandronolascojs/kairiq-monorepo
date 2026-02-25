/**
 * Country User Activity Service
 *
 * Aggregates active user counts per country from tracked_app.default_country.
 * Drives the `country_demand` signal in the priority scoring algorithm —
 * countries with 0 active users get priority = 0, so their keyword×country
 * pairs are never queued (saves API calls).
 *
 * Called once per day by the cron handler, before priority recomputation,
 * so the fresh country weights feed into that day's refresh_priority scores.
 *
 * Aggregation logic:
 *   SELECT default_country, COUNT(DISTINCT user_id)
 *   FROM tracked_app
 *   WHERE NOT is_archived
 *   GROUP BY default_country
 *
 * Then upserts each (country, activeUserCount) into country_user_activity.
 * Countries that previously had users but now have 0 are set to 0 (not deleted).
 */

import type { Database } from "@kairiq-monorepo/db";
import { countryUserActivity } from "@kairiq-monorepo/db/schema/country-user-activity";
import { trackedApp } from "@kairiq-monorepo/db/schema/tracked-apps";
import { eq, sql } from "drizzle-orm";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CountryActivityRow {
	country: string;
	activeUserCount: number;
}

export interface AggregationResult {
	/** Countries updated (count changed) */
	updated: number;
	/** Countries newly inserted (first time seeing this country) */
	inserted: number;
	/** Countries zeroed out (had users before, now have 0) */
	zeroed: number;
	/** Total distinct countries seen in this run */
	totalCountries: number;
}

// ─── Service ──────────────────────────────────────────────────────────────────

export class CountryUserActivityService {
	constructor(private readonly db: Database) {}

	/**
	 * Aggregate active users per country and upsert into country_user_activity.
	 *
	 * A user "operates in" a country when they have at least one non-archived
	 * tracked app whose default_country matches that country.
	 *
	 * Returns a summary of what changed.
	 */
	async aggregate(): Promise<AggregationResult> {
		// 1. Aggregate: count distinct users per default_country
		const rows = await this.db
			.select({
				country: trackedApp.defaultCountry,
				activeUserCount: sql<number>`COUNT(DISTINCT ${trackedApp.userId})::int`,
			})
			.from(trackedApp)
			.where(eq(trackedApp.isArchived, false))
			.groupBy(trackedApp.defaultCountry);

		if (rows.length === 0) {
			console.log("[CountryActivity] No tracked apps found — skipping aggregation.");
			return { updated: 0, inserted: 0, zeroed: 0, totalCountries: 0 };
		}

		// 2. Load current state to classify changes
		const existing = await this.db
			.select({
				country: countryUserActivity.country,
				activeUserCount: countryUserActivity.activeUserCount,
			})
			.from(countryUserActivity);

		const existingMap = new Map(existing.map((r) => [r.country, r.activeUserCount]));
		const incomingSet = new Set(rows.map((r) => r.country));

		let inserted = 0;
		let updated = 0;

		// 3. Upsert all countries with fresh counts
		for (const row of rows) {
			const prev = existingMap.get(row.country);

			if (prev === undefined) {
				inserted++;
			} else if (prev !== row.activeUserCount) {
				updated++;
			}
			// unchanged rows are still upserted — cheap and keeps updated_at fresh
		}

		await this.db
			.insert(countryUserActivity)
			.values(
				rows.map((r) => ({
					country: r.country,
					activeUserCount: r.activeUserCount,
				})),
			)
			.onConflictDoUpdate({
				target: countryUserActivity.country,
				set: {
					activeUserCount: sql`excluded.active_user_count`,
					updatedAt: sql`NOW()`,
				},
			});

		// 4. Zero out countries that no longer have any tracked apps
		//    (don't delete — keep history, but signal = 0 to priority scorer)
		const zeroed: string[] = [];
		for (const [country] of existingMap) {
			if (!incomingSet.has(country)) {
				zeroed.push(country);
			}
		}

		if (zeroed.length > 0) {
			for (const country of zeroed) {
				await this.db
					.update(countryUserActivity)
					.set({ activeUserCount: 0, updatedAt: new Date() })
					.where(eq(countryUserActivity.country, country));
			}
		}

		console.log(
			"[CountryActivity] Aggregation complete: " +
				`${rows.length} countries, ` +
				`${inserted} inserted, ${updated} updated, ${zeroed.length} zeroed.`,
		);

		return {
			updated,
			inserted,
			zeroed: zeroed.length,
			totalCountries: rows.length,
		};
	}

	/**
	 * Get the current country→userCount map.
	 * Used by KeywordPriorityService to load country weights.
	 */
	async getCountryMap(): Promise<Map<string, number>> {
		const rows = await this.db
			.select({
				country: countryUserActivity.country,
				activeUserCount: countryUserActivity.activeUserCount,
			})
			.from(countryUserActivity);

		return new Map(rows.map((r) => [r.country, r.activeUserCount]));
	}
}
