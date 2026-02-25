/**
 * Keyword Service — On-Demand + Persistence Layer
 *
 * Two flows:
 *
 * 1. ON-DEMAND (user search):
 *    User searches keyword + country → check DB → if missing/stale, fetch from
 *    iTunes API for THAT country only → compute metrics → persist → return.
 *
 * 2. CRON (global refresh):
 *    Cron picks keywords from DB → for each keyword, fan out to ALL countries →
 *    queue each (keyword, country) pair → worker scrapes + persists.
 *    If rate-limited, re-queue the job (never give up).
 *
 * Rate limit handling:
 *   - Infinite retry with exponential backoff inside ITunesSearchAPI
 *   - If API returns "rate_limited" after max retries, we return it so the caller
 *     (cron/queue worker) can re-queue the job and sleep the worker
 */

import {
	computeKeywordMetrics,
	ITunesSearchAPI,
	type ITunesSearchResult,
	jitter,
	type KeywordMetrics,
	type PriorMetrics,
	type SearchResultApp,
	sleep,
} from "@kairiq-monorepo/scraper";
import type { Store } from "@kairiq-monorepo/types";
import {
	KEYWORD_ON_DEMAND_STALENESS_HOURS,
	SCRAPER_POLITE_DELAY_MS,
	SCRAPER_POLITE_JITTER_MS,
} from "@kairiq-monorepo/types";
import { and, eq, gte, sql } from "drizzle-orm";
import type { Database } from "@kairiq-monorepo/db";

import { globalKeyword } from "@kairiq-monorepo/db/schema/global-keywords";
import { keywordAppRanking } from "@kairiq-monorepo/db/schema/keyword-app-rankings";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ScrapeResult {
	success: boolean;
	keyword: string;
	country: string;
	store: Store;
	totalApps: number;
	metrics?: KeywordMetrics;
	apps: SearchResultApp[];
	error?: string;
	/** Whether this data is stale and a background refresh has been queued */
	isRefreshing?: boolean;
	status:
		| "ok"
		| "no_results"
		| "rate_limited"
		| "error"
		| "fresh_from_db"
		| "stale_refreshing";
}

// ─── Service ──────────────────────────────────────────────────────────────────

export class KeywordService {
	private api: ITunesSearchAPI;
	private db: Database;

	constructor(db: Database) {
		this.db = db;
		this.api = new ITunesSearchAPI();
	}

	// ─── ON-DEMAND: User Search ───────────────────────────────────────────────

	/**
	 * Called when a user searches a keyword + country.
	 *
	 * 1. Check DB — if fresh data exists (< STALENESS_HOURS old), return it.
	 * 2. If missing or stale, fetch from iTunes API for THIS country only.
	 * 3. If rate-limited, return stale data (if any) with isRefreshing=true
	 *    instead of blocking the HTTP request. The cron/queue will refresh later.
	 * 4. Compute metrics, persist to DB, return.
	 */
	async searchKeyword(
		keyword: string,
		country: string,
		store: Store,
	): Promise<ScrapeResult> {
		const normalizedKeyword = keyword.toLowerCase().trim();
		const normalizedCountry = country.toUpperCase();

		// 1. Check DB for fresh data
		const existing = await this.getFromDb(
			normalizedKeyword,
			normalizedCountry,
			store,
		);

		if (existing) {
			return {
				success: true,
				keyword: normalizedKeyword,
				country: normalizedCountry,
				store,
				totalApps: existing.searchResultsCount ?? 0,
				metrics: undefined, // caller reads from DB directly
				apps: [],
				status: "fresh_from_db",
			};
		}

		// 2. Not in DB or stale — fetch from iTunes API (single country)
		const result = await this.fetchAndPersist(
			normalizedKeyword,
			normalizedCountry,
			store,
		);

		// 3. If rate-limited, try to return stale data with "refreshing" flag
		if (result.status === "rate_limited") {
			const staleData = await this.getStaleFromDb(
				normalizedKeyword,
				normalizedCountry,
				store,
			);

			if (staleData) {
				return {
					success: true,
					keyword: normalizedKeyword,
					country: normalizedCountry,
					store,
					totalApps: staleData.searchResultsCount ?? 0,
					metrics: undefined,
					apps: [],
					isRefreshing: true,
					status: "stale_refreshing",
				};
			}
			// No stale data either — return rate_limited as-is
		}

		return result;
	}

	// ─── CRON: Single keyword+country scrape ──────────────────────────────────

	/**
	 * Called by cron/queue worker for a specific keyword+country.
	 * Always fetches fresh data (ignores staleness check).
	 */
	async scrapeKeyword(
		keyword: string,
		country: string,
		store: Store,
	): Promise<ScrapeResult> {
		const normalizedKeyword = keyword.toLowerCase().trim();
		const normalizedCountry = country.toUpperCase();
		return this.fetchAndPersist(normalizedKeyword, normalizedCountry, store);
	}

	/**
	 * Scrape multiple keyword+country pairs sequentially.
	 * Returns results including any that were rate-limited (for re-queuing).
	 */
	async scrapeKeywords(
		items: Array<{ keyword: string; country: string; store: Store }>,
		onProgress?: (done: number, total: number, result: ScrapeResult) => void,
	): Promise<ScrapeResult[]> {
		const results: ScrapeResult[] = [];

		for (let i = 0; i < items.length; i++) {
			const item = items[i]!;
			const result = await this.scrapeKeyword(
				item.keyword,
				item.country,
				item.store,
			);
			results.push(result);
			onProgress?.(i + 1, items.length, result);

			// Polite delay between requests
			await sleep(jitter(SCRAPER_POLITE_DELAY_MS, SCRAPER_POLITE_JITTER_MS));
		}

		return results;
	}

	// ─── Private: Core fetch + persist ─────────────────────────────────────────

	private async fetchAndPersist(
		keyword: string,
		country: string,
		store: Store,
	): Promise<ScrapeResult> {
		// Fetch from iTunes API (has its own aggressive retry logic)
		const apiResult: ITunesSearchResult = await this.api.search(
			keyword,
			country,
		);

		if (apiResult.status === "rate_limited") {
			// Caller (cron worker) should re-queue this job
			return {
				success: false,
				keyword,
				country,
				store,
				totalApps: 0,
				apps: [],
				status: "rate_limited",
				error: apiResult.errorMessage,
			};
		}

		if (apiResult.status === "error") {
			return {
				success: false,
				keyword,
				country,
				store,
				totalApps: 0,
				apps: [],
				status: "error",
				error: apiResult.errorMessage,
			};
		}

		if (apiResult.status === "no_results") {
			return {
				success: true,
				keyword,
				country,
				store,
				totalApps: 0,
				apps: [],
				status: "no_results",
			};
		}

		// Convert iTunes results to SearchResultApp
		const apps: SearchResultApp[] = apiResult.results.map((app, idx) => ({
			position: idx + 1,
			appId: String(app.trackId),
			appName: app.trackName,
			developerName: app.artistName || null,
			iconUrl: app.artworkUrl100 || app.artworkUrl60 || null,
			rating: app.averageUserRating || null,
			ratingCount: app.userRatingCount || null,
			price: app.formattedPrice || null,
			isUniversal:
				app.supportedDevices?.some((d) => d.includes("iPad")) || false,
		}));

		// Compute metrics
		const priorMetrics = await this.getPriorMetrics(keyword, country, store);
		const metrics = await computeKeywordMetrics(
			keyword,
			country,
			apps,
			apiResult.totalResults,
			priorMetrics,
		);

		// Persist to DB
		await this.persistResults(metrics, apps, store);

		return {
			success: true,
			keyword,
			country,
			store,
			totalApps: apiResult.totalResults,
			apps,
			metrics,
			status: "ok",
		};
	}

	// ─── Private: DB helpers ──────────────────────────────────────────────────

	/**
	 * Check if we have fresh data in DB (within staleness threshold).
	 * Returns the row if fresh, null if missing or stale.
	 */
	private async getFromDb(
		keyword: string,
		country: string,
		store: Store,
	): Promise<{
		popularity: number | null;
		difficulty: number | null;
		opportunity: number | null;
		searchResultsCount: number | null;
	} | null> {
		const stalenessThreshold = new Date();
		stalenessThreshold.setHours(
			stalenessThreshold.getHours() - KEYWORD_ON_DEMAND_STALENESS_HOURS,
		);

		const rows = await this.db
			.select({
				popularity: globalKeyword.popularity,
				difficulty: globalKeyword.difficulty,
				opportunity: globalKeyword.opportunity,
				searchResultsCount: globalKeyword.searchResultsCount,
				metricsUpdatedAt: globalKeyword.metricsUpdatedAt,
			})
			.from(globalKeyword)
			.where(
				and(
					eq(globalKeyword.keyword, keyword),
					eq(globalKeyword.country, country),
					eq(globalKeyword.store, store),
					gte(globalKeyword.metricsUpdatedAt, stalenessThreshold),
				),
			)
			.limit(1);

		if (rows.length === 0) return null;
		return rows[0]!;
	}

	/**
	 * Get any existing data from DB regardless of staleness.
	 * Used when rate-limited — return stale data rather than nothing.
	 */
	private async getStaleFromDb(
		keyword: string,
		country: string,
		store: Store,
	): Promise<{
		popularity: number | null;
		difficulty: number | null;
		opportunity: number | null;
		searchResultsCount: number | null;
	} | null> {
		const rows = await this.db
			.select({
				popularity: globalKeyword.popularity,
				difficulty: globalKeyword.difficulty,
				opportunity: globalKeyword.opportunity,
				searchResultsCount: globalKeyword.searchResultsCount,
			})
			.from(globalKeyword)
			.where(
				and(
					eq(globalKeyword.keyword, keyword),
					eq(globalKeyword.country, country),
					eq(globalKeyword.store, store),
				),
			)
			.limit(1);

		if (rows.length === 0) return null;
		return rows[0]!;
	}

	private async getPriorMetrics(
		keyword: string,
		country: string,
		store: Store,
	): Promise<PriorMetrics | null> {
		const rows = await this.db
			.select({
				popularity: globalKeyword.popularity,
				difficulty: globalKeyword.difficulty,
				opportunity: globalKeyword.opportunity,
			})
			.from(globalKeyword)
			.where(
				and(
					eq(globalKeyword.keyword, keyword),
					eq(globalKeyword.country, country),
					eq(globalKeyword.store, store),
				),
			)
			.limit(1);

		if (rows.length === 0) return null;
		return rows[0]!;
	}

	private async persistResults(
		metrics: KeywordMetrics,
		apps: SearchResultApp[],
		store: Store,
	): Promise<void> {
		// 1. Upsert global_keyword
		await this.db
			.insert(globalKeyword)
			.values({
				keyword: metrics.keyword,
				country: metrics.country,
				store,
				niche: "On-Demand",
				popularity: metrics.popularity,
				difficulty: metrics.difficulty,
				opportunity: metrics.opportunity,
				autocompletePosition: metrics.signals.autocompletePosition,
				titleMatchCount: metrics.signals.titleMatchCount,
				searchResultsCount: metrics.signals.searchPageResultCount,
				trendDirection: metrics.trendDirection,
				popularityDelta: metrics.popularityDelta,
				topAppsJson: metrics.signals.top10Apps.map((a) => ({
					position: a.position,
					appId: a.appId,
					appName: a.appName,
					developerName: a.developerName,
					iconUrl: a.iconUrl,
					rating: a.averageRating,
					ratingCount: a.ratingCount,
				})),
				metricsUpdatedAt: new Date(),
			})
			.onConflictDoUpdate({
				target: [
					globalKeyword.keyword,
					globalKeyword.country,
					globalKeyword.store,
				],
				set: {
					popularity: sql`excluded.popularity`,
					difficulty: sql`excluded.difficulty`,
					opportunity: sql`excluded.opportunity`,
					autocompletePosition: sql`excluded.autocomplete_position`,
					titleMatchCount: sql`excluded.title_match_count`,
					searchResultsCount: sql`excluded.search_results_count`,
					trendDirection: sql`excluded.trend_direction`,
					popularityDelta: sql`excluded.popularity_delta`,
					topAppsJson: sql`excluded.top_apps_json`,
					metricsUpdatedAt: new Date(),
					updatedAt: new Date(),
				},
			});

		// 2. Upsert keyword_app_ranking for ALL apps
		if (apps.length === 0) return;

		const today = new Date();
		today.setHours(0, 0, 0, 0);

		const CHUNK_SIZE = 100;
		for (let i = 0; i < apps.length; i += CHUNK_SIZE) {
			const chunk = apps.slice(i, i + CHUNK_SIZE);

			await this.db
				.insert(keywordAppRanking)
				.values(
					chunk.map((app) => ({
						keyword: metrics.keyword,
						country: metrics.country,
						store,
						storeAppId: app.appId,
						appName: app.appName,
						developerName: app.developerName,
						iconUrl: app.iconUrl,
						position: app.position,
						averageRating: app.rating,
						ratingCount: app.ratingCount,
						price: app.price
							? Number.parseFloat(app.price.replace(/[^0-9.]/g, "")) || null
							: null,
						scrapedAt: today,
					})),
				)
				.onConflictDoUpdate({
					target: [
						keywordAppRanking.keyword,
						keywordAppRanking.country,
						keywordAppRanking.store,
						keywordAppRanking.storeAppId,
						keywordAppRanking.scrapedAt,
					],
					set: {
						appName: sql`excluded.app_name`,
						developerName: sql`excluded.developer_name`,
						iconUrl: sql`COALESCE(excluded.icon_url, keyword_app_ranking.icon_url)`,
						position: sql`excluded.position`,
						averageRating: sql`excluded.average_rating`,
						ratingCount: sql`excluded.rating_count`,
					},
				});
		}
	}
}
