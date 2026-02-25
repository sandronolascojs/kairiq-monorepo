/**
 * Keyword Priority Service — DB Layer for Priority Scoring
 *
 * Thin service that:
 *   1. Reads raw signals from DB (global_keyword, country_user_activity, system_config)
 *   2. Calls pure scoring functions from @kairiq-monorepo/scraper
 *   3. Writes computed refresh_priority back to global_keyword
 *
 * Called by the daily cron handler before queuing the daily batch.
 *
 * Also provides:
 *   - getTopPriorityKeywords(): returns the daily batch ordered by priority
 *   - getSystemConfig(): reads runtime config from system_config table
 *   - decayAllSearchCounts(): applies daily decay to search_count_30d
 *   - recomputeAllPriorities(): full re-score of all active keywords
 */

import {
	computeRefreshPriority,
	type PriorityInput,
} from "@kairiq-monorepo/scraper";
import type { Store } from "@kairiq-monorepo/types";
import {
	CONFIG_DEFAULTS,
	CONFIG_KEYS,
} from "@kairiq-monorepo/types";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import type { Database } from "@kairiq-monorepo/db";

import { countryUserActivity } from "@kairiq-monorepo/db/schema/country-user-activity";
import { globalKeyword } from "@kairiq-monorepo/db/schema/global-keywords";
import { systemConfig } from "@kairiq-monorepo/db/schema/system-config";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PriorityKeyword {
	id: string;
	keyword: string;
	country: string;
	store: Store;
	refreshPriority: number;
}

export interface DailyBatchResult {
	rotationDays: number;
	dailyBudget: number;
	totalActiveKeywords: number;
	keywords: PriorityKeyword[];
}

// ─── Service ──────────────────────────────────────────────────────────────────

export class KeywordPriorityService {
	private db: Database;

	constructor(db: Database) {
		this.db = db;
	}

	// ─── System Config ────────────────────────────────────────────────────────

	/**
	 * Read a config value from system_config table.
	 * Falls back to CONFIG_DEFAULTS if key not found.
	 */
	async getConfigValue(key: string): Promise<string> {
		const rows = await this.db
			.select({ value: systemConfig.value })
			.from(systemConfig)
			.where(eq(systemConfig.key, key))
			.limit(1);

		if (rows.length > 0) return rows[0]!.value;
		return CONFIG_DEFAULTS[key] ?? "";
	}

	async getRotationDays(): Promise<number> {
		const val = await this.getConfigValue(CONFIG_KEYS.KEYWORD_ROTATION_DAYS);
		return Number.parseInt(val, 10) || 7;
	}

	async getMinPriorityForRefresh(): Promise<number> {
		const val = await this.getConfigValue(CONFIG_KEYS.MIN_PRIORITY_FOR_REFRESH);
		return Number.parseFloat(val) || 5;
	}

	async getDailyApiBudget(): Promise<number> {
		const val = await this.getConfigValue(CONFIG_KEYS.DAILY_API_BUDGET);
		return Number.parseInt(val, 10) || 2500;
	}

	// ─── Country User Activity ────────────────────────────────────────────────

	/**
	 * Get active user counts per country.
	 * Returns a Map<country, activeUserCount> for O(1) lookup.
	 */
	async getCountryUserCounts(): Promise<Map<string, number>> {
		const rows = await this.db
			.select({
				country: countryUserActivity.country,
				activeUserCount: countryUserActivity.activeUserCount,
			})
			.from(countryUserActivity);

		const map = new Map<string, number>();
		for (const row of rows) {
			map.set(row.country, row.activeUserCount);
		}
		return map;
	}

	// ─── Priority Recomputation ───────────────────────────────────────────────

	/**
	 * Apply daily decay to all search_count_30d values.
	 * ~3% daily decay = 30-day half-life.
	 * Should run once per day before recomputeAllPriorities().
	 */
	async decayAllSearchCounts(): Promise<number> {
		// floor(search_count_30d * 0.97) — skip rows that are already 0
		const result = await this.db
			.update(globalKeyword)
			.set({
				searchCount30d: sql<number>`GREATEST(0, FLOOR(${globalKeyword.searchCount30d} * 0.97))`,
				updatedAt: new Date(),
			})
			.where(gt(globalKeyword.searchCount30d, 0));

		// Drizzle doesn't return affected row count from update easily,
		// so we return -1 to indicate "executed"
		return result ? -1 : 0;
	}

	/**
	 * Recompute refresh_priority for ALL keywords in the system.
	 *
	 * Steps:
	 *   1. Load country user counts (for country_demand scoring)
	 *   2. Load rotation_days from system_config
	 *   3. Stream all global_keyword rows
	 *   4. For each, compute refresh_priority using pure scoring functions
	 *   5. Batch-update back to DB
	 *
	 * This is designed to run in a daily cron (before queuing).
	 * For 2,000 keywords × 10 countries with users = 20,000 rows,
	 * this takes ~2-5s on a dedicated Postgres instance.
	 */
	async recomputeAllPriorities(): Promise<{ updated: number; skipped: number }> {
		const [countryUsers, rotationDays] = await Promise.all([
			this.getCountryUserCounts(),
			this.getRotationDays(),
		]);

		// Fetch all keywords with their scoring signals
		const allKeywords = await this.db
			.select({
				id: globalKeyword.id,
				keyword: globalKeyword.keyword,
				country: globalKeyword.country,
				store: globalKeyword.store,
				popularity: globalKeyword.popularity,
				difficulty: globalKeyword.difficulty,
				opportunity: globalKeyword.opportunity,
				searchCount30d: globalKeyword.searchCount30d,
				favoriteCount: globalKeyword.favoriteCount,
				trackedAppCount: globalKeyword.trackedAppCount,
				metricsUpdatedAt: globalKeyword.metricsUpdatedAt,
				refreshPriority: globalKeyword.refreshPriority,
			})
			.from(globalKeyword);

		const now = new Date();
		let updated = 0;
		let skipped = 0;

		// Process in batches to avoid massive single queries
		const BATCH_SIZE = 200;
		const updates: Array<{ id: string; priority: number }> = [];

		for (const kw of allKeywords) {
			const usersInCountry = countryUsers.get(kw.country) ?? 0;

			// Calculate days since last refresh
			let daysSinceRefresh: number | null = null;
			if (kw.metricsUpdatedAt) {
				const diffMs = now.getTime() - kw.metricsUpdatedAt.getTime();
				daysSinceRefresh = diffMs / (1000 * 60 * 60 * 24);
			}

			const input: PriorityInput = {
				searchCount30d: kw.searchCount30d,
				favoriteCount: kw.favoriteCount,
				trackedAppCount: kw.trackedAppCount,
				daysSinceRefresh,
				popularity: kw.popularity,
				difficulty: kw.difficulty,
				opportunity: kw.opportunity,
				usersInCountry,
				rotationDays,
			};

			const result = computeRefreshPriority(input);

			// Only update if priority changed (avoid unnecessary writes)
			if (Math.abs(result.total - kw.refreshPriority) >= 0.5) {
				updates.push({ id: kw.id, priority: result.total });
			} else {
				skipped++;
			}
		}

		// Batch update priorities
		for (let i = 0; i < updates.length; i += BATCH_SIZE) {
			const batch = updates.slice(i, i + BATCH_SIZE);

			// Use a CASE statement for efficient batch update
			if (batch.length > 0) {
				const ids = batch.map((u) => u.id);
				const cases = batch
					.map((u) => `WHEN '${u.id}' THEN ${u.priority}`)
					.join(" ");

				await this.db.execute(
					sql`UPDATE global_keyword
						SET refresh_priority = CASE id ${sql.raw(cases)} END,
						    updated_at = NOW()
						WHERE id IN (${sql.join(
							ids.map((id) => sql`${id}`),
							sql`, `,
						)})`,
				);

				updated += batch.length;
			}
		}

		console.log(
			`[PriorityService] Recomputed ${updated} priorities (${skipped} unchanged, ${allKeywords.length} total)`,
		);

		return { updated, skipped };
	}

	// ─── Daily Batch Selection ────────────────────────────────────────────────

	/**
	 * Get the daily batch of keywords to queue for scraping.
	 *
	 * 1. Read rotation_days + daily_api_budget from system_config
	 * 2. Count total active keywords (priority > min_threshold)
	 * 3. Calculate daily budget = min(total / rotation_days, daily_api_budget)
	 * 4. Return top N keywords ordered by refresh_priority DESC
	 *
	 * The cron handler calls this, then sends each keyword to the queue.
	 */
	async getDailyBatch(): Promise<DailyBatchResult> {
		const [rotationDays, minPriority, maxBudget] = await Promise.all([
			this.getRotationDays(),
			this.getMinPriorityForRefresh(),
			this.getDailyApiBudget(),
		]);

		// Count total active keywords (above minimum priority)
		const countResult = await this.db
			.select({ count: sql<number>`COUNT(*)::int` })
			.from(globalKeyword)
			.where(gt(globalKeyword.refreshPriority, minPriority));

		const totalActiveKeywords = countResult[0]?.count ?? 0;

		// Calculate daily budget: spread total keywords over rotation_days,
		// but never exceed the safety cap from system_config
		const naturalBudget = Math.ceil(totalActiveKeywords / Math.max(rotationDays, 1));
		const dailyBudget = Math.min(naturalBudget, maxBudget);

		// Fetch top N keywords by priority
		const keywords = await this.db
			.select({
				id: globalKeyword.id,
				keyword: globalKeyword.keyword,
				country: globalKeyword.country,
				store: globalKeyword.store,
				refreshPriority: globalKeyword.refreshPriority,
			})
			.from(globalKeyword)
			.where(gt(globalKeyword.refreshPriority, minPriority))
			.orderBy(desc(globalKeyword.refreshPriority))
			.limit(dailyBudget);

		console.log(
			`[PriorityService] Daily batch: ${keywords.length}/${totalActiveKeywords} active keywords ` +
				`(budget: ${dailyBudget}, rotation: ${rotationDays}d, min_priority: ${minPriority})`,
		);

		return {
			rotationDays,
			dailyBudget,
			totalActiveKeywords,
			keywords: keywords as PriorityKeyword[],
		};
	}

	// ─── On-Demand: Increment Search Count ────────────────────────────────────

	/**
	 * Increment search_count_30d when a user searches a keyword.
	 * Also updates last_searched_at. Called by the on-demand search flow.
	 */
	async incrementSearchCount(
		keyword: string,
		country: string,
		store: Store,
	): Promise<void> {
		await this.db
			.update(globalKeyword)
			.set({
				searchCount30d: sql`${globalKeyword.searchCount30d} + 1`,
				lastSearchedAt: new Date(),
				updatedAt: new Date(),
			})
			.where(
				and(
					eq(globalKeyword.keyword, keyword.toLowerCase().trim()),
					eq(globalKeyword.country, country.toUpperCase()),
					eq(globalKeyword.store, store),
				),
			);
	}
}
