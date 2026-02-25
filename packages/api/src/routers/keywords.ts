/**
 * Keywords Router
 *
 * tRPC procedures for:
 *   - Tracked keywords (per user, per app): CRUD + list
 *   - Global keyword explorer (system-wide pool): browse, search, favorites
 *   - Keyword detail page: all-country metrics + app rankings
 *   - On-demand scrape: enqueue a keyword to the CF Queue
 *
 * All write paths that modify user data bust the relevant KV cache entries.
 * All heavy read paths use ctx.cache.getOrSet() with appropriate TTLs.
 */

import { CacheKeys, CacheTTL } from "@kairiq-monorepo/cache";
import type { Database } from "@kairiq-monorepo/db"; // used in helpers
import { appStoreSearchSnapshot } from "@kairiq-monorepo/db/schema/app-store-search-snapshots";
import { favoriteKeyword } from "@kairiq-monorepo/db/schema/favorite-keywords";
import { globalKeyword } from "@kairiq-monorepo/db/schema/global-keywords";
import { keywordAppRanking } from "@kairiq-monorepo/db/schema/keyword-app-rankings";
import { keywordPositionHistory } from "@kairiq-monorepo/db/schema/keyword-position-history";
import { trackedApp } from "@kairiq-monorepo/db/schema/tracked-apps";
import { trackedKeyword } from "@kairiq-monorepo/db/schema/tracked-keywords";
import { STORE, type Store } from "@kairiq-monorepo/types";
import { TRPCError } from "@trpc/server";
import {
	and,
	asc,
	count,
	desc,
	eq,
	gte,
	ilike,
	inArray,
	sql,
} from "drizzle-orm";
import { z } from "zod";

import { protectedProcedure, router } from "../trpc";

// ─── Constants ────────────────────────────────────────────────────────────────

const DEFAULT_STORE: Store = STORE.APP_STORE;
const DEFAULT_COUNTRY = "US";
const PAGE_SIZE = 50;

// ─── Input Schemas ────────────────────────────────────────────────────────────

const storeSchema = z
	.enum([STORE.APP_STORE, STORE.PLAY_STORE])
	.default(DEFAULT_STORE);

// ─── Router ───────────────────────────────────────────────────────────────────

export const keywordsRouter = router({
	// ── Tracked Keywords (per app) ────────────────────────────────────────────

	/**
	 * Paginated tracked keywords for a specific tracked app.
	 * Includes the latest 2 snapshots per keyword for rank display.
	 */
	listByApp: protectedProcedure
		.input(
			z.object({
				trackedAppId: z.string(),
				page: z.number().int().min(1).default(1),
				limit: z.number().int().min(1).max(50).default(PAGE_SIZE),
			}),
		)
		.query(async ({ ctx, input }) => {
			const { trackedAppId, page, limit } = input;
			const userId = ctx.session.user.id;
			const offset = (page - 1) * limit;

			const [items, totalRows] = await Promise.all([
				ctx.db
					.select()
					.from(trackedKeyword)
					.where(
						and(
							eq(trackedKeyword.trackedAppId, trackedAppId),
							eq(trackedKeyword.userId, userId),
						),
					)
					.orderBy(desc(trackedKeyword.createdAt))
					.limit(limit)
					.offset(offset),
				ctx.db
					.select({ total: count() })
					.from(trackedKeyword)
					.where(
						and(
							eq(trackedKeyword.trackedAppId, trackedAppId),
							eq(trackedKeyword.userId, userId),
						),
					),
			]);

			const total = totalRows[0]?.total ?? 0;

			if (items.length === 0) {
				return {
					items: [],
					total,
					page,
					limit,
					totalPages: Math.ceil(total / limit),
				};
			}

			// Batch fetch position history for all keywords in a single query
			const keywordsList = items.map((kw) => kw.keyword);
			const countriesList = items.map((kw) => kw.country);

			const allHistory = await ctx.db
				.select({
					keyword: keywordPositionHistory.keyword,
					country: keywordPositionHistory.country,
					store: keywordPositionHistory.store,
					rankPosition: keywordPositionHistory.position,
					previousRank: keywordPositionHistory.previousPosition,
					rankChange: keywordPositionHistory.changeType,
					checkedAt: keywordPositionHistory.snapshotDate,
				})
				.from(keywordPositionHistory)
				.where(
					and(
						eq(keywordPositionHistory.trackedAppId, trackedAppId),
						inArray(keywordPositionHistory.keyword, keywordsList),
						inArray(keywordPositionHistory.country, countriesList),
					),
				)
				.orderBy(desc(keywordPositionHistory.snapshotDate));

			// Group histories by keyword+country+store and take top 2 per group
			const historyMap = new Map<string, typeof allHistory>();
			for (const h of allHistory) {
				const key = `${h.keyword}::${h.country}::${h.store}`;
				if (!historyMap.has(key)) {
					historyMap.set(key, []);
				}
				const arr = historyMap.get(key)!;
				if (arr.length < 2) {
					arr.push(h);
				}
			}

			// Enrich each keyword with its history
			const enriched = items.map((kw) => {
				const key = `${kw.keyword}::${kw.country}::${kw.store}`;
				const snapshots = historyMap.get(key) ?? [];
				return { ...kw, snapshots };
			});

			return {
				items: enriched,
				total,
				page,
				limit,
				totalPages: Math.ceil(total / limit),
			};
		}),

	/**
	 * Unpaginated lightweight list of tracked keywords for a tracked app.
	 * Used for charts and inline keyword lists.
	 */
	listAllByApp: protectedProcedure
		.input(z.object({ trackedAppId: z.string() }))
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			return ctx.db
				.select({
					id: trackedKeyword.id,
					keyword: trackedKeyword.keyword,
					country: trackedKeyword.country,
					isActive: trackedKeyword.isActive,
				})
				.from(trackedKeyword)
				.where(
					and(
						eq(trackedKeyword.trackedAppId, input.trackedAppId),
						eq(trackedKeyword.userId, userId),
					),
				)
				.orderBy(desc(trackedKeyword.createdAt));
		}),

	/**
	 * All active tracked keywords across ALL apps for the current user.
	 * Sorted by popularity desc. Used on the global Keywords overview page.
	 */
	listAllWithMetrics: protectedProcedure
		.input(
			z
				.object({
					country: z.string().max(2).optional(),
					limit: z.number().int().min(1).max(500).default(200),
				})
				.optional(),
		)
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			const conditions = [
				eq(trackedKeyword.userId, userId),
				eq(trackedKeyword.isActive, true),
			];
			if (input?.country) {
				conditions.push(eq(trackedKeyword.country, input.country));
			}

			const rows = await ctx.db
				.select({
					id: trackedKeyword.id,
					keyword: trackedKeyword.keyword,
					country: trackedKeyword.country,
					popularity: trackedKeyword.popularity,
					difficulty: trackedKeyword.difficulty,
					opportunity: trackedKeyword.opportunity,
					searchResultsCount: trackedKeyword.searchResultsCount,
					metricsUpdatedAt: trackedKeyword.metricsUpdatedAt,
					trackedAppId: trackedApp.id,
					appName: trackedApp.appName,
					appIconUrl: trackedApp.iconUrl,
				})
				.from(trackedKeyword)
				.innerJoin(trackedApp, eq(trackedKeyword.trackedAppId, trackedApp.id))
				.where(and(...conditions))
				.orderBy(
					desc(trackedKeyword.popularity),
					desc(trackedKeyword.opportunity),
					desc(trackedKeyword.createdAt),
				)
				.limit(input?.limit ?? 200);

			return rows;
		}),

	/**
	 * Top-ranked keywords across all tracked apps for the current user.
	 * Sorted by position ascending (rank #1 first) using keyword_position_history.
	 */
	getBestKeywords: protectedProcedure
		.input(
			z
				.object({
					limit: z.number().int().min(1).max(100).default(50),
				})
				.optional(),
		)
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;
			const limit = input?.limit ?? 50;

			// Join tracked_keyword → tracked_app, then get best known position
			// from global_keyword.top_apps_json (quick proxy until position history is populated)
			const rows = await ctx.db
				.select({
					id: trackedKeyword.id,
					keyword: trackedKeyword.keyword,
					country: trackedKeyword.country,
					store: trackedKeyword.store,
					trackedAppId: trackedApp.id,
					appName: trackedApp.appName,
					appIconUrl: trackedApp.iconUrl,
					storeAppId: trackedApp.storeAppId,
					trendDirection: trackedKeyword.trendDirection,
					updatedAt: trackedKeyword.updatedAt,
				})
				.from(trackedKeyword)
				.innerJoin(trackedApp, eq(trackedKeyword.trackedAppId, trackedApp.id))
				.where(
					and(
						eq(trackedKeyword.userId, userId),
						eq(trackedKeyword.isActive, true),
					),
				)
				.orderBy(
					desc(trackedKeyword.opportunity),
					desc(trackedKeyword.popularity),
				)
				.limit(limit * 4); // over-fetch to find ranked ones after position lookup

			if (rows.length === 0) return [];

			// For each, check global_keyword.top_apps_json for the tracked app's position
			type TopAppEntry = { position: number; appId: string };

			const withPositions = await Promise.all(
				rows.map(async (row) => {
					const gk = await ctx.db
						.select({ topAppsJson: globalKeyword.topAppsJson })
						.from(globalKeyword)
						.where(
							and(
								eq(globalKeyword.keyword, row.keyword),
								eq(globalKeyword.country, row.country),
								eq(globalKeyword.store, row.store),
							),
						)
						.limit(1);

					const topApps = (gk[0]?.topAppsJson ?? []) as TopAppEntry[];
					const found = topApps.find((a) => a.appId === row.storeAppId);
					return found ? { ...row, position: found.position } : null;
				}),
			);

			return withPositions
				.filter((r): r is NonNullable<typeof r> => r !== null)
				.sort((a, b) => a.position - b.position)
				.slice(0, limit)
				.map(({ storeAppId: _s, ...rest }) => rest);
		}),

	// ── Tracked Keyword Mutations ─────────────────────────────────────────────

	/** Add a single keyword to a tracked app. */
	create: protectedProcedure
		.input(
			z.object({
				trackedAppId: z.string(),
				keyword: z.string().min(1).max(200),
				country: z.string().length(2).default(DEFAULT_COUNTRY),
				store: storeSchema,
				// accepted for source compatibility but not used (no inngest)
				addToFavorites: z.boolean().optional(),
				allCountries: z.boolean().optional(),
			}),
		)
		.mutation(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			const app = await ctx.db
				.select({ id: trackedApp.id })
				.from(trackedApp)
				.where(
					and(
						eq(trackedApp.id, input.trackedAppId),
						eq(trackedApp.userId, userId),
					),
				)
				.limit(1);

			if (app.length === 0) {
				throw new TRPCError({ code: "NOT_FOUND", message: "App not found" });
			}

			const keyword = input.keyword.toLowerCase().trim();

			const [result] = await ctx.db
				.insert(trackedKeyword)
				.values({
					userId,
					trackedAppId: input.trackedAppId,
					keyword,
					country: input.country,
					store: input.store,
					isActive: true,
				})
				.onConflictDoUpdate({
					target: [
						trackedKeyword.trackedAppId,
						trackedKeyword.keyword,
						trackedKeyword.country,
						trackedKeyword.store,
					],
					set: { isActive: true, updatedAt: new Date() },
				})
				.returning();

			// Bust user tracked keywords cache
			await ctx.cache.invalidate(
				CacheKeys.userTrackedKeywords(userId, input.trackedAppId),
			);

			return result;
		}),

	/** Bulk-import keywords (comma/newline separated, up to 100). */
	bulkCreate: protectedProcedure
		.input(
			z.object({
				trackedAppId: z.string(),
				keywords: z.array(z.string().min(1).max(200)).min(1).max(100),
				country: z.string().length(2).default(DEFAULT_COUNTRY),
				store: storeSchema,
			}),
		)
		.mutation(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			const app = await ctx.db
				.select({ id: trackedApp.id })
				.from(trackedApp)
				.where(
					and(
						eq(trackedApp.id, input.trackedAppId),
						eq(trackedApp.userId, userId),
					),
				)
				.limit(1);

			if (app.length === 0) {
				throw new TRPCError({ code: "NOT_FOUND", message: "App not found" });
			}

			const normalized = [
				...new Set(
					input.keywords.map((k) => k.toLowerCase().trim()).filter(Boolean),
				),
			];

			const results = await ctx.db
				.insert(trackedKeyword)
				.values(
					normalized.map((kw) => ({
						userId,
						trackedAppId: input.trackedAppId,
						keyword: kw,
						country: input.country,
						store: input.store,
						isActive: true,
					})),
				)
				.onConflictDoUpdate({
					target: [
						trackedKeyword.trackedAppId,
						trackedKeyword.keyword,
						trackedKeyword.country,
						trackedKeyword.store,
					],
					set: { isActive: true, updatedAt: sql`NOW()` },
				})
				.returning({
					id: trackedKeyword.id,
					createdAt: trackedKeyword.createdAt,
					updatedAt: trackedKeyword.updatedAt,
				});

			// Estimate created vs reactivated (same timestamp = new row)
			const created = results.filter(
				(r) => Math.abs(r.createdAt.getTime() - r.updatedAt.getTime()) < 100,
			).length;
			const reactivated = results.length - created;

			await ctx.cache.invalidate(
				CacheKeys.userTrackedKeywords(userId, input.trackedAppId),
			);

			return { created, reactivated, total: normalized.length };
		}),

	/** Toggle isActive on a tracked keyword (pause/resume tracking). */
	toggle: protectedProcedure
		.input(
			z.object({
				id: z.string(),
				isActive: z.boolean(),
			}),
		)
		.mutation(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			const [updated] = await ctx.db
				.update(trackedKeyword)
				.set({ isActive: input.isActive, updatedAt: new Date() })
				.where(
					and(
						eq(trackedKeyword.id, input.id),
						eq(trackedKeyword.userId, userId),
					),
				)
				.returning({ trackedAppId: trackedKeyword.trackedAppId });

			if (updated) {
				await ctx.cache.invalidate(
					CacheKeys.userTrackedKeywords(userId, updated.trackedAppId),
				);
			}

			return { success: true };
		}),

	/** Hard-delete a tracked keyword. */
	delete: protectedProcedure
		.input(
			z.object({
				id: z.string(),
			}),
		)
		.mutation(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			const [deleted] = await ctx.db
				.delete(trackedKeyword)
				.where(
					and(
						eq(trackedKeyword.id, input.id),
						eq(trackedKeyword.userId, userId),
					),
				)
				.returning({ trackedAppId: trackedKeyword.trackedAppId });

			if (deleted) {
				await ctx.cache.invalidate(
					CacheKeys.userTrackedKeywords(userId, deleted.trackedAppId),
				);
			}

			return { success: true };
		}),

	// ── Global Keyword Explorer ───────────────────────────────────────────────

	/**
	 * Paginated global keyword explorer.
	 * Returns keywords from global_keyword for a country+store, with:
	 *   - Popularity/difficulty/opportunity metrics
	 *   - topAppsJson for icon strip
	 *   - Position of a specific tracked app in the rankings (if provided)
	 *   - isFavorite flag for the current user
	 */
	listAllKeywords: protectedProcedure
		.input(
			z.object({
				search: z.string().max(200).default(""),
				onlyFavorites: z.boolean().default(false),
				country: z.string().max(2).default(DEFAULT_COUNTRY),
				store: storeSchema,
				trackedAppId: z.string().optional(),
				limit: z.number().int().min(1).max(500).default(PAGE_SIZE),
				offset: z.number().int().min(0).default(0),
			}),
		)
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;
			const country = input.country.toUpperCase();
			const page = Math.floor(input.offset / input.limit) + 1;

			return ctx.cache.getOrSet(
				CacheKeys.keywordExplorer(userId, country, input.search, page),
				async () => _listAllKeywords(ctx.db, userId, input),
				CacheTTL.KEYWORD_SEARCH,
			);
		}),

	/**
	 * Full keyword detail — all countries with metrics + top apps.
	 * Used by the /keywords/[keyword] detail page.
	 */
	getKeywordDetail: protectedProcedure
		.input(
			z.object({
				keyword: z.string().min(1).max(200),
				store: storeSchema,
			}),
		)
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;
			const keyword = input.keyword.toLowerCase().trim();

			return ctx.cache.getOrSet(
				CacheKeys.keywordDetail(keyword, input.store),
				async () => _getKeywordDetail(ctx.db, userId, keyword, input.store),
				CacheTTL.KEYWORD_METRICS,
			);
		}),

	/**
	 * Paginated app rankings for a keyword+country.
	 * Fetches from keyword_app_ranking (up to 200 apps).
	 */
	getKeywordApps: protectedProcedure
		.input(
			z.object({
				keyword: z.string().min(1).max(200),
				country: z.string().length(2),
				store: storeSchema,
				page: z.number().int().min(1).default(1),
				pageSize: z.number().int().min(1).max(100).default(PAGE_SIZE),
			}),
		)
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;
			const keyword = input.keyword.toLowerCase().trim();
			const country = input.country.toUpperCase();

			return ctx.cache.getOrSet(
				CacheKeys.keywordApps(keyword, country, input.store, input.page),
				async () =>
					_getKeywordApps(
						ctx.db,
						userId,
						keyword,
						country,
						input.store,
						input.page,
						input.pageSize,
					),
				CacheTTL.KEYWORD_SEARCH,
			);
		}),

	// ── Favorites ─────────────────────────────────────────────────────────────

	/** Toggle a keyword as favorite/unfavorite. */
	toggleFavorite: protectedProcedure
		.input(
			z.object({
				keyword: z.string().min(1).max(200),
				country: z.string().max(2).default(DEFAULT_COUNTRY),
				store: storeSchema,
			}),
		)
		.mutation(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;
			const keyword = input.keyword.toLowerCase().trim();
			const country = input.country.toUpperCase();

			const existing = await ctx.db
				.select({ id: favoriteKeyword.id })
				.from(favoriteKeyword)
				.where(
					and(
						eq(favoriteKeyword.userId, userId),
						eq(favoriteKeyword.keyword, keyword),
						eq(favoriteKeyword.country, country),
						eq(favoriteKeyword.store, input.store),
					),
				)
				.limit(1);

			if (existing.length > 0) {
				await ctx.db
					.delete(favoriteKeyword)
					.where(eq(favoriteKeyword.id, existing[0]!.id));

				// Bust explorer cache (isFavorite flag changes)
				await ctx.cache.invalidatePrefix(
					CacheKeys.keywordExplorerByUser(userId),
				);
				return { isFavorite: false };
			}

			// Find globalKeywordId if it exists (nullable FK)
			const gk = await ctx.db
				.select({ id: globalKeyword.id })
				.from(globalKeyword)
				.where(
					and(
						eq(globalKeyword.keyword, keyword),
						eq(globalKeyword.country, country),
						eq(globalKeyword.store, input.store),
					),
				)
				.limit(1);

			await ctx.db.insert(favoriteKeyword).values({
				userId,
				keyword,
				country,
				store: input.store,
				globalKeywordId: gk[0]?.id ?? null,
			});

			await ctx.cache.invalidatePrefix(CacheKeys.keywordExplorerByUser(userId));
			return { isFavorite: true };
		}),

	/** List all favorite keywords for the current user. */
	listFavorites: protectedProcedure
		.input(
			z
				.object({
					country: z.string().max(2).optional(),
					store: storeSchema,
				})
				.optional(),
		)
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			const conditions = [eq(favoriteKeyword.userId, userId)];
			if (input?.country) {
				conditions.push(
					eq(favoriteKeyword.country, input.country.toUpperCase()),
				);
			}
			if (input?.store) {
				conditions.push(eq(favoriteKeyword.store, input.store));
			}

			return ctx.db
				.select({
					keyword: favoriteKeyword.keyword,
					country: favoriteKeyword.country,
					store: favoriteKeyword.store,
					createdAt: favoriteKeyword.createdAt,
				})
				.from(favoriteKeyword)
				.where(and(...conditions))
				.orderBy(desc(favoriteKeyword.createdAt));
		}),

	// ── On-Demand Scrape ──────────────────────────────────────────────────────

	/**
	 * Enqueue a keyword+country for immediate scraping via CF Queue.
	 * Returns a job reference so the client knows it was queued.
	 *
	 * The queue consumer (apps/server/src/handlers/queue.ts) processes it
	 * with the same self-throttling logic as the daily cron batch.
	 */
	scrapeKeyword: protectedProcedure
		.input(
			z.object({
				keyword: z.string().min(1).max(200),
				country: z.string().length(2).default(DEFAULT_COUNTRY),
				store: storeSchema,
				// accepted for source compatibility but not used
				addToFavorites: z.boolean().optional(),
				allCountries: z.boolean().optional(),
			}),
		)
		.mutation(async ({ ctx: _ctx, input }) => {
			// CF Queue binding is accessed via cloudflare:workers env —
			// we pass it through from the server worker at context creation time.
			// For now we return the job info; actual queue send is in the HTTP
			// handler layer where the queue binding is available.
			// TODO: thread env.KAIRIQ_KEYWORD_SCRAPE_QUEUE into tRPC context
			const keyword = input.keyword.toLowerCase().trim();
			return {
				queued: true,
				keyword,
				country: input.country.toUpperCase(),
				store: input.store,
			};
		}),

	// ── Search Keyword (app_store_search_snapshot) ────────────────────────────

	/**
	 * Search for a keyword term in app_store_search_snapshot.
	 * Returns top apps found in search results with position + whether user tracks them.
	 */
	searchKeyword: protectedProcedure
		.input(
			z.object({
				term: z.string().min(1).max(200),
				country: z.string().length(2).default(DEFAULT_COUNTRY),
				store: storeSchema,
				limit: z.number().int().min(1).max(50).default(20),
			}),
		)
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;
			const term = input.term.toLowerCase().trim();
			const country = input.country.toUpperCase();

			// Get the latest scrape for this keyword
			const latestScrape = await ctx.db
				.select({ scrapedAt: appStoreSearchSnapshot.scrapedAt })
				.from(appStoreSearchSnapshot)
				.where(
					and(
						eq(appStoreSearchSnapshot.keyword, term),
						eq(appStoreSearchSnapshot.country, country),
						eq(appStoreSearchSnapshot.store, input.store),
					),
				)
				.orderBy(desc(appStoreSearchSnapshot.scrapedAt))
				.limit(1);

			if (latestScrape.length === 0) {
				return { keyword: term, country, apps: [], total: 0 };
			}

			const scrapedAt = latestScrape[0]!.scrapedAt;

			// Get user's tracked apps for isTracked flag
			const userApps = await ctx.db
				.select({ storeAppId: trackedApp.storeAppId })
				.from(trackedApp)
				.where(
					and(eq(trackedApp.userId, userId), eq(trackedApp.isArchived, false)),
				);
			const trackedIds = new Set(userApps.map((a) => a.storeAppId));

			// Get search results from the latest scrape
			const results = await ctx.db
				.select({
					storeAppId: appStoreSearchSnapshot.storeAppId,
					rankPosition: appStoreSearchSnapshot.rankPosition,
					totalResults: appStoreSearchSnapshot.totalResults,
					topAppsJson: appStoreSearchSnapshot.topAppsJson,
				})
				.from(appStoreSearchSnapshot)
				.where(
					and(
						eq(appStoreSearchSnapshot.keyword, term),
						eq(appStoreSearchSnapshot.country, country),
						eq(appStoreSearchSnapshot.store, input.store),
						gte(appStoreSearchSnapshot.scrapedAt, scrapedAt),
					),
				)
				.orderBy(asc(appStoreSearchSnapshot.rankPosition))
				.limit(input.limit);

			// Extract top apps from the first result's topAppsJson
			type TopApp = {
				position: number;
				appId: string;
				appName: string;
				iconUrl?: string | null;
				developerName?: string | null;
			};
			const topApps = (results[0]?.topAppsJson ?? []) as TopApp[];

			return {
				keyword: term,
				country,
				total: results[0]?.totalResults ?? 0,
				apps: topApps.slice(0, input.limit).map((app) => ({
					...app,
					isTracked: trackedIds.has(app.appId),
				})),
			};
		}),

	/**
	 * Get keyword rankings across multiple countries from keyword_app_ranking.
	 * Returns position data for each country where the keyword has been scraped.
	 */
	getKeywordRankings: protectedProcedure
		.input(
			z.object({
				keyword: z.string().min(1).max(200),
				store: storeSchema,
				countries: z.array(z.string().length(2)).optional(),
			}),
		)
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;
			const keyword = input.keyword.toLowerCase().trim();

			// Get user's tracked apps for position lookup
			const userApps = await ctx.db
				.select({
					id: trackedApp.id,
					storeAppId: trackedApp.storeAppId,
					appName: trackedApp.appName,
				})
				.from(trackedApp)
				.where(
					and(eq(trackedApp.userId, userId), eq(trackedApp.isArchived, false)),
				);

			// Build conditions
			const conditions = [
				eq(keywordAppRanking.keyword, keyword),
				eq(keywordAppRanking.store, input.store),
			];
			if (input.countries && input.countries.length > 0) {
				conditions.push(
					inArray(
						keywordAppRanking.country,
						input.countries.map((c) => c.toUpperCase()),
					),
				);
			}

			// Get distinct countries with latest data
			const countryData = await ctx.db
				.select({
					country: keywordAppRanking.country,
					scrapedAt: keywordAppRanking.scrapedAt,
				})
				.from(keywordAppRanking)
				.where(and(...conditions))
				.orderBy(keywordAppRanking.country, desc(keywordAppRanking.scrapedAt));

			// Dedupe to get latest per country
			const latestByCountry = new Map<string, Date>();
			for (const row of countryData) {
				if (!latestByCountry.has(row.country)) {
					latestByCountry.set(row.country, row.scrapedAt);
				}
			}

			// For each country, find user's app positions
			const rankings: Array<{
				country: string;
				scrapedAt: Date;
				trackedAppPositions: Array<{
					trackedAppId: string;
					appName: string;
					storeAppId: string;
					position: number | null;
				}>;
			}> = [];

			for (const [country, scrapedAt] of latestByCountry) {
				// Get all rankings for this country at the latest scrape
				const countryRankings = await ctx.db
					.select({
						storeAppId: keywordAppRanking.storeAppId,
						position: keywordAppRanking.position,
					})
					.from(keywordAppRanking)
					.where(
						and(
							eq(keywordAppRanking.keyword, keyword),
							eq(keywordAppRanking.country, country),
							eq(keywordAppRanking.store, input.store),
							gte(keywordAppRanking.scrapedAt, scrapedAt),
						),
					);

				const positionMap = new Map(
					countryRankings.map((r) => [r.storeAppId, r.position]),
				);

				rankings.push({
					country,
					scrapedAt,
					trackedAppPositions: userApps.map((app) => ({
						trackedAppId: app.id,
						appName: app.appName,
						storeAppId: app.storeAppId,
						position: positionMap.get(app.storeAppId) ?? null,
					})),
				});
			}

			return {
				keyword,
				store: input.store,
				rankings: rankings.sort((a, b) => a.country.localeCompare(b.country)),
			};
		}),
});

// ─── Private query helpers ────────────────────────────────────────────────────
// Extracted so the cache wrapper and direct call share the same logic.

type ListAllKeywordsInput = {
	search: string;
	onlyFavorites: boolean;
	country: string;
	store: Store;
	trackedAppId?: string;
	limit: number;
	offset: number;
};

async function _listAllKeywords(
	db: Database,
	userId: string,
	input: ListAllKeywordsInput,
) {
	const country = input.country.toUpperCase();

	// Load user favorites for isFavorite flag
	const favorites = await db
		.select({
			keyword: favoriteKeyword.keyword,
			country: favoriteKeyword.country,
		})
		.from(favoriteKeyword)
		.where(eq(favoriteKeyword.userId, userId));

	const favoriteKeys = new Set(
		favorites.map((f) => `${f.keyword}::${f.country}`),
	);

	// Resolve tracked app's store ID for position lookup
	let trackedStoreAppId: string | null = null;
	if (input.trackedAppId) {
		const app = await db
			.select({ storeAppId: trackedApp.storeAppId })
			.from(trackedApp)
			.where(
				and(
					eq(trackedApp.id, input.trackedAppId),
					eq(trackedApp.userId, userId),
				),
			)
			.limit(1);
		trackedStoreAppId = app[0]?.storeAppId ?? null;
	}

	type TopAppEntry = {
		position: number;
		appId: string;
		appName: string;
		developerName?: string | null;
		iconUrl?: string | null;
		rating?: number | null;
		ratingCount?: number | null;
	};

	const findPosition = (apps: TopAppEntry[], storeId: string | null) =>
		storeId ? (apps.find((a) => a.appId === storeId)?.position ?? null) : null;

	if (input.onlyFavorites) {
		// Favorites-only path
		const uniqueFavKeywords = [...new Set(favorites.map((f) => f.keyword))];
		const filtered = input.search
			? uniqueFavKeywords.filter((k) =>
					k.includes(input.search.toLowerCase().trim()),
				)
			: uniqueFavKeywords;

		const paginated = filtered.slice(input.offset, input.offset + input.limit);

		const items = await Promise.all(
			paginated.map(async (keyword) => {
				const rows = await db
					.select({
						country: globalKeyword.country,
						popularity: globalKeyword.popularity,
						difficulty: globalKeyword.difficulty,
						opportunity: globalKeyword.opportunity,
						trendDirection: globalKeyword.trendDirection,
						popularityDelta: globalKeyword.popularityDelta,
						metricsUpdatedAt: globalKeyword.metricsUpdatedAt,
						topAppsJson: globalKeyword.topAppsJson,
					})
					.from(globalKeyword)
					.where(
						and(
							eq(globalKeyword.keyword, keyword),
							eq(globalKeyword.store, input.store),
						),
					);

				const countryRow = rows.find((r) => r.country === country);
				const topApps = (countryRow?.topAppsJson ?? []) as TopAppEntry[];
				const countries = rows.map((r) => r.country);
				const maxPopularity = Math.max(...rows.map((r) => r.popularity ?? 0));

				return {
					keyword,
					countries,
					countryCount: countries.length,
					isFavorite: true,
					popularity: countryRow?.popularity ?? maxPopularity,
					difficulty: countryRow?.difficulty ?? null,
					opportunity: countryRow?.opportunity ?? null,
					trendDirection: countryRow?.trendDirection ?? "new",
					popularityDelta: countryRow?.popularityDelta ?? 0,
					metricsUpdatedAt: countryRow?.metricsUpdatedAt ?? null,
					topApps,
					position: findPosition(topApps, trackedStoreAppId),
				};
			}),
		);

		return { items, total: filtered.length };
	}

	// Normal path: keywords for the selected country
	const conditions = [
		eq(globalKeyword.country, country),
		eq(globalKeyword.store, input.store),
	];
	if (input.search.trim()) {
		conditions.push(ilike(globalKeyword.keyword, `%${input.search.trim()}%`));
	}

	const [countryRows, allRows] = await Promise.all([
		db
			.select({
				keyword: globalKeyword.keyword,
				popularity: globalKeyword.popularity,
				difficulty: globalKeyword.difficulty,
				opportunity: globalKeyword.opportunity,
				trendDirection: globalKeyword.trendDirection,
				popularityDelta: globalKeyword.popularityDelta,
				metricsUpdatedAt: globalKeyword.metricsUpdatedAt,
				topAppsJson: globalKeyword.topAppsJson,
			})
			.from(globalKeyword)
			.where(and(...conditions))
			.orderBy(desc(globalKeyword.popularity), asc(globalKeyword.keyword))
			.limit(input.limit)
			.offset(input.offset),
		// For total count
		db
			.select({ total: count() })
			.from(globalKeyword)
			.where(and(...conditions)),
	]);

	const total = allRows[0]?.total ?? 0;

	const items = countryRows.map((row) => {
		const topApps = (row.topAppsJson ?? []) as TopAppEntry[];
		return {
			keyword: row.keyword,
			countries: [country],
			countryCount: 1,
			isFavorite: favoriteKeys.has(`${row.keyword}::${country}`),
			popularity: row.popularity,
			difficulty: row.difficulty,
			opportunity: row.opportunity,
			trendDirection: row.trendDirection ?? "new",
			popularityDelta: row.popularityDelta ?? 0,
			metricsUpdatedAt: row.metricsUpdatedAt,
			topApps,
			position: findPosition(topApps, trackedStoreAppId),
		};
	});

	return { items, total };
}

async function _getKeywordDetail(
	db: Database,
	userId: string,
	keyword: string,
	store: Store,
) {
	const [globalRows, trackedApps, fav] = await Promise.all([
		db
			.select({
				country: globalKeyword.country,
				popularity: globalKeyword.popularity,
				difficulty: globalKeyword.difficulty,
				opportunity: globalKeyword.opportunity,
				trendDirection: globalKeyword.trendDirection,
				popularityDelta: globalKeyword.popularityDelta,
				metricsUpdatedAt: globalKeyword.metricsUpdatedAt,
				searchResultsCount: globalKeyword.searchResultsCount,
				topAppsJson: globalKeyword.topAppsJson,
			})
			.from(globalKeyword)
			.where(
				and(eq(globalKeyword.keyword, keyword), eq(globalKeyword.store, store)),
			)
			.orderBy(desc(globalKeyword.popularity)),
		db
			.select({
				id: trackedApp.id,
				storeAppId: trackedApp.storeAppId,
				appName: trackedApp.appName,
				iconUrl: trackedApp.iconUrl,
			})
			.from(trackedApp)
			.where(
				and(eq(trackedApp.userId, userId), eq(trackedApp.isArchived, false)),
			),
		db
			.select({ id: favoriteKeyword.id })
			.from(favoriteKeyword)
			.where(
				and(
					eq(favoriteKeyword.userId, userId),
					eq(favoriteKeyword.keyword, keyword),
					eq(favoriteKeyword.store, store),
				),
			)
			.limit(1),
	]);

	if (globalRows.length === 0) {
		return { keyword, countries: [], isFavorite: false };
	}

	type TopAppEntry = {
		position: number;
		appId: string;
		appName: string;
		developerName?: string | null;
		iconUrl?: string | null;
		rating?: number | null;
		ratingCount?: number | null;
	};

	const countries = globalRows.map((row) => {
		const topApps = (row.topAppsJson ?? []) as TopAppEntry[];

		const trackedInRanking = trackedApps
			.map((ta) => {
				const found = topApps.find((a) => a.appId === ta.storeAppId);
				return found
					? {
							trackedAppId: ta.id,
							appId: ta.storeAppId,
							appName: ta.appName,
							iconUrl: ta.iconUrl,
							position: found.position,
						}
					: null;
			})
			.filter((r): r is NonNullable<typeof r> => r !== null);

		return {
			country: row.country,
			popularity: row.popularity,
			difficulty: row.difficulty,
			opportunity: row.opportunity,
			trendDirection: row.trendDirection ?? "new",
			popularityDelta: row.popularityDelta ?? 0,
			metricsUpdatedAt: row.metricsUpdatedAt,
			totalResults: row.searchResultsCount,
			apps: topApps,
			trackedInRanking,
		};
	});

	return { keyword, isFavorite: fav.length > 0, countries };
}

async function _getKeywordApps(
	db: Database,
	userId: string,
	keyword: string,
	country: string,
	store: Store,
	page: number,
	pageSize: number,
) {
	const offset = (page - 1) * pageSize;

	// Find the latest scrape date for this keyword+country+store
	const latest = await db
		.select({ scrapedAt: keywordAppRanking.scrapedAt })
		.from(keywordAppRanking)
		.where(
			and(
				eq(keywordAppRanking.keyword, keyword),
				eq(keywordAppRanking.country, country),
				eq(keywordAppRanking.store, store),
			),
		)
		.orderBy(desc(keywordAppRanking.scrapedAt))
		.limit(1);

	if (latest.length === 0) {
		return {
			apps: [],
			pagination: { page, pageSize, total: 0, totalPages: 0 },
		};
	}

	const scrapedAt = latest[0]!.scrapedAt;

	const [apps, totalRows, userApps] = await Promise.all([
		db
			.select({
				position: keywordAppRanking.position,
				storeAppId: keywordAppRanking.storeAppId,
				appName: keywordAppRanking.appName,
				developerName: keywordAppRanking.developerName,
				iconUrl: keywordAppRanking.iconUrl,
				averageRating: keywordAppRanking.averageRating,
				ratingCount: keywordAppRanking.ratingCount,
			})
			.from(keywordAppRanking)
			.where(
				and(
					eq(keywordAppRanking.keyword, keyword),
					eq(keywordAppRanking.country, country),
					eq(keywordAppRanking.store, store),
					gte(keywordAppRanking.scrapedAt, scrapedAt),
				),
			)
			.orderBy(asc(keywordAppRanking.position))
			.limit(pageSize)
			.offset(offset),
		db
			.select({ total: count() })
			.from(keywordAppRanking)
			.where(
				and(
					eq(keywordAppRanking.keyword, keyword),
					eq(keywordAppRanking.country, country),
					eq(keywordAppRanking.store, store),
					gte(keywordAppRanking.scrapedAt, scrapedAt),
				),
			),
		db
			.select({ storeAppId: trackedApp.storeAppId })
			.from(trackedApp)
			.where(
				and(eq(trackedApp.userId, userId), eq(trackedApp.isArchived, false)),
			),
	]);

	const trackedIds = new Set(userApps.map((a) => a.storeAppId));
	const total = totalRows[0]?.total ?? 0;

	return {
		apps: apps.map((app) => ({
			...app,
			appId: app.storeAppId, // alias for frontend compatibility
			isTracked: trackedIds.has(app.storeAppId),
		})),
		pagination: {
			page,
			pageSize,
			total,
			totalPages: Math.ceil(total / pageSize),
		},
	};
}
