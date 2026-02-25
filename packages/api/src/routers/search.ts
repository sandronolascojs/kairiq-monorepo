/**
 * Search Router (Public)
 *
 * Unified keyword + app search with:
 *   - Rate limiting: 10 searches per user per day (cached in KV)
 *   - Auto-scrape: If keyword not in DB, scrape from iTunes
 *   - Analysis: Compute popularity/difficulty/opportunity metrics
 *   - Public cache: Results cached by keyword+country (no userId)
 *
 * Two search modes:
 *   1. Keyword search: Find apps ranking for a keyword
 *   2. App search: Find apps by name/term
 */

import { CacheKeys, CacheTTL } from "@kairiq-monorepo/cache";
import { globalKeyword } from "@kairiq-monorepo/db/schema/global-keywords";
import { keywordAppRanking } from "@kairiq-monorepo/db/schema/keyword-app-rankings";
import { ITunesSearchAPI } from "@kairiq-monorepo/scraper";
import { STORE } from "@kairiq-monorepo/types";
import { TRPCError } from "@trpc/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";

import { protectedProcedure, router } from "../trpc";
import type { AppSearchResult } from "./types";

const itunesApi = new ITunesSearchAPI();

const DAILY_SEARCH_LIMIT = 10;
const RATE_LIMIT_TTL = 24 * 3600; // 24 hours

// ─── Metric computation (shared with analysis router) ───────────────────────────

async function computePopularity(
	keyword: string,
	country: string,
): Promise<number> {
	try {
		const url = `https://search.itunes.apple.com/WebObjects/MZSearchHints.woa/wa/hints?clientApplication=Software&term=${encodeURIComponent(keyword)}&country=${country.toUpperCase()}`;
		const res = await fetch(url, { signal: AbortSignal.timeout(8_000) });
		if (!res.ok) return 5;
		const data = (await res.json()) as { hints?: Array<{ term: string }> };
		const hints = data.hints?.map((h) => h.term.toLowerCase()) ?? [];

		const exactIdx = hints.indexOf(keyword.toLowerCase());
		if (exactIdx !== -1) return Math.max(5, 100 - exactIdx * 10);

		const prefixIdx = hints.findIndex((h) =>
			h.startsWith(keyword.toLowerCase()),
		);
		if (prefixIdx !== -1) return Math.max(5, 80 - prefixIdx * 10);

		return 5;
	} catch {
		return 5;
	}
}

async function computeDifficulty(
	keyword: string,
	country: string,
): Promise<number> {
	try {
		const url = `https://itunes.apple.com/search?term=${encodeURIComponent(keyword)}&country=${country.toUpperCase()}&entity=software&limit=10`;
		const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
		if (!res.ok) return 50;
		const data = (await res.json()) as {
			resultCount: number;
			results: Array<{ trackName?: string }>;
		};
		const results = data.results ?? [];
		if (results.length === 0) return 0;

		const kw = keyword.toLowerCase();
		const matchCount = results.filter((r) =>
			(r.trackName ?? "").toLowerCase().includes(kw),
		).length;

		return Math.min(100, Math.round((matchCount / results.length) * 100));
	} catch {
		return 50;
	}
}

async function computeMetrics(
	keyword: string,
	country: string,
): Promise<{ popularity: number; difficulty: number; opportunity: number }> {
	const [popularity, difficulty] = await Promise.all([
		computePopularity(keyword, country),
		computeDifficulty(keyword, country),
	]);
	return {
		popularity,
		difficulty,
		opportunity: Math.round(popularity - difficulty * 0.5),
	};
}

// ─── Helper to get/check rate limit ─────────────────────────────────────────────────────

async function getSearchCount(
	ctx: {
		cache: {
			get: <T>(key: string) => Promise<{ hit: boolean; data?: T }>;
			set: (key: string, data: unknown, ttl: number) => Promise<void>;
		};
	},
	userId: string,
): Promise<{ count: number; remaining: number }> {
	const key = `search:limit:${userId}`;
	const cached = await ctx.cache.get<{ count: number; resetAt: number }>(key);

	const now = Date.now();
	if (cached.hit && cached.data && cached.data.resetAt > now) {
		return {
			count: cached.data.count,
			remaining: DAILY_SEARCH_LIMIT - cached.data.count,
		};
	}

	return { count: 0, remaining: DAILY_SEARCH_LIMIT };
}

async function incrementSearchCount(
	ctx: {
		cache: {
			get: <T>(key: string) => Promise<{ hit: boolean; data?: T }>;
			set: (key: string, data: unknown, ttl: number) => Promise<void>;
		};
	},
	userId: string,
): Promise<void> {
	const key = `search:limit:${userId}`;
	const now = Date.now();
	const resetAt = now + RATE_LIMIT_TTL * 1000;

	const cached = await ctx.cache.get<{ count: number; resetAt: number }>(key);
	const newCount = cached.hit && cached.data ? cached.data.count + 1 : 1;

	await ctx.cache.set(key, { count: newCount, resetAt }, RATE_LIMIT_TTL);
}

// ─── Router ─────────────────────────────────────────────────────────────────────

export const searchRouter = router({
	/**
	 * Unified search: keyword or app search.
	 * If keyword exists in DB, return cached results.
	 * If not, scrape from iTunes, compute metrics, store in DB, and return results.
	 */
	search: protectedProcedure
		.input(
			z.object({
				query: z.string().min(1).max(200),
				country: z.string().length(2).default("US"),
			}),
		)
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;
			const query = input.query.toLowerCase().trim();
			const country = input.country.toUpperCase();

			// Check rate limit
			const { remaining } = await getSearchCount(ctx, userId);
			if (remaining <= 0) {
				throw new TRPCError({
					code: "TOO_MANY_REQUESTS",
					message: `Daily search limit reached (${DAILY_SEARCH_LIMIT} searches per day). Please try again tomorrow.`,
				});
			}

			// Check if keyword exists in global_keyword table
			const existing = await ctx.db
				.select()
				.from(globalKeyword)
				.where(
					and(
						eq(globalKeyword.keyword, query),
						eq(globalKeyword.country, country),
						eq(globalKeyword.store, STORE.APP_STORE),
					),
				)
				.limit(1);

			if (existing.length > 0) {
				// Cache hit - return existing data
				await incrementSearchCount(ctx, userId);

				// Get app rankings for keyword
				const rankings = await ctx.db
					.select()
					.from(keywordAppRanking)
					.where(
						and(
							eq(keywordAppRanking.keyword, query),
							eq(keywordAppRanking.country, country),
							eq(keywordAppRanking.store, STORE.APP_STORE),
						),
					)
					.orderBy(asc(keywordAppRanking.position))
					.limit(200);

				return {
					type: "keyword" as const,
					keyword: query,
					country,
					apps: rankings.map((r) => ({
						position: r.position,
						appId: r.storeAppId,
						appName: r.appName,
						developerName: r.developerName,
						iconUrl: r.iconUrl,
						category: null,
						averageRating: r.averageRating,
						ratingCount: r.ratingCount,
						price: null,
						formattedPrice: null,
						bundleId: null,
					})),
					metrics: {
						popularity: existing[0]!.popularity,
						difficulty: existing[0]!.difficulty,
						opportunity: existing[0]!.opportunity,
					},
					fromCache: true,
					remaining: remaining - 1,
				};
			}

			// Not in DB - scrape from iTunes
			const cacheKey = CacheKeys.searchResults(query, country);
			const cached = await ctx.cache.get<{
				keyword: string;
				country: string;
				apps: AppSearchResult[];
				metrics: {
					popularity: number;
					difficulty: number;
					opportunity: number;
				};
			}>(cacheKey);

			if (cached.hit) {
				await incrementSearchCount(ctx, userId);
				return { ...cached.data!, fromCache: true, remaining: remaining - 1 };
			}

			// Scrape from iTunes
			const result = await itunesApi.search(query, country, 200);
			if (result.status !== "ok") {
				throw new TRPCError({
					code: "INTERNAL_SERVER_ERROR",
					message: "Failed to search iTunes",
				});
			}

			const apps: AppSearchResult[] = result.results.map((app, idx) => ({
				position: idx + 1,
				appId: String(app.trackId),
				appName: app.trackName,
				appStoreUrl: app.trackViewUrl,
				iconUrl: app.artworkUrl100,
				developerName: app.artistName,
				category: app.primaryGenreName,
				averageRating: app.averageUserRating ?? null,
				ratingCount: app.userRatingCount ?? 0,
				price: app.price ?? 0,
				formattedPrice: app.formattedPrice,
				bundleId: app.bundleId,
			}));

			// Compute metrics
			const metrics = await computeMetrics(query, country);

			// Store in DB for future use
			try {
				await ctx.db
					.insert(globalKeyword)
					.values({
						keyword: query,
						country,
						store: STORE.APP_STORE,
						niche: "",
						popularity: metrics.popularity,
						difficulty: metrics.difficulty,
						opportunity: metrics.opportunity,
						searchResultsCount: apps.length,
						topAppsJson: apps.slice(0, 10).map((a) => ({
							position: a.position,
							appId: a.appId,
							appName: a.appName,
							developerName: a.developerName,
							iconUrl: a.iconUrl,
							rating: a.averageRating,
							ratingCount: a.ratingCount,
						})),
					})
					.onConflictDoNothing();
			} catch {
				// Ignore DB errors - still return results
			}

			// Store in cache for 5 hours
			const responseData = {
				type: "keyword" as const,
				keyword: query,
				country,
				apps,
				metrics,
				fromCache: false,
				remaining: remaining - 1,
			};

			await ctx.cache.set(cacheKey, responseData, CacheTTL.SEARCH_RESULTS);
			await incrementSearchCount(ctx, userId);

			return responseData;
		}),

	/**
	 * Get current search limit status
	 */
	getSearchLimit: protectedProcedure.query(async ({ ctx }) => {
		const userId = ctx.session.user.id;
		const { count, remaining } = await getSearchCount(ctx, userId);
		return { count, remaining, max: DAILY_SEARCH_LIMIT };
	}),
});
