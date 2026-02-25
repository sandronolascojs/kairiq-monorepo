/**
 * Analysis Router
 *
 * Keyword intelligence: popularity, difficulty, opportunity metrics.
 * Metrics are computed on-demand (or via background CF Queues/Crons)
 * and stored on the tracked_keyword row.
 *
 * Metric definitions:
 *   popularity      0–100  — Apple autocomplete position heuristic
 *   difficulty      0–100  — fraction of top-10 results whose title contains the keyword × 10
 *   opportunity    -50–100 — popularity - (difficulty × 0.5)
 */

import { CacheKeys, CacheTTL } from "@kairiq-monorepo/cache";
import { keywordSuggestion } from "@kairiq-monorepo/db/schema/keyword-suggestions";
import { trackedApp } from "@kairiq-monorepo/db/schema/tracked-apps";
import { trackedKeyword } from "@kairiq-monorepo/db/schema/tracked-keywords";
import { STORE } from "@kairiq-monorepo/types";
import { TRPCError } from "@trpc/server";
import { and, asc, avg, desc, eq, isNotNull } from "drizzle-orm";
import { z } from "zod";

import { protectedProcedure, router } from "../trpc";

// ─── Metric computation helpers ───────────────────────────────────────────────

interface KeywordMetrics {
	popularity: number;
	difficulty: number;
	opportunity: number;
}

/**
 * Compute popularity via Apple autocomplete position heuristic.
 * Position 1 = 100, position 10 = 10, not found = 5 (minimum).
 */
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

		// Exact match
		const exactIdx = hints.indexOf(keyword.toLowerCase());
		if (exactIdx !== -1) {
			return Math.max(5, 100 - exactIdx * 10);
		}
		// Prefix match
		const prefixIdx = hints.findIndex((h) =>
			h.startsWith(keyword.toLowerCase()),
		);
		if (prefixIdx !== -1) {
			return Math.max(5, 80 - prefixIdx * 10);
		}
		return 5;
	} catch {
		return 5;
	}
}

/**
 * Compute difficulty via iTunes search: fraction of top-10 results whose
 * title contains the exact keyword × 10, clamped to 0–100.
 */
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

/**
 * Compute all three metrics for a keyword+country pair.
 */
async function computeMetrics(
	keyword: string,
	country: string,
): Promise<KeywordMetrics> {
	const [popularity, difficulty] = await Promise.all([
		computePopularity(keyword, country),
		computeDifficulty(keyword, country),
	]);
	const opportunity = Math.round(popularity - difficulty * 0.5);
	return { popularity, difficulty, opportunity };
}

// ─── Router ───────────────────────────────────────────────────────────────────

export const analysisRouter = router({
	/**
	 * Get stored keyword intelligence metrics for a single tracked keyword.
	 */
	getKeywordMetrics: protectedProcedure
		.input(z.object({ trackedKeywordId: z.string() }))
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			return ctx.cache.getOrSet(
				CacheKeys.analysisKeywordMetrics(input.trackedKeywordId),
				async () => {
					const [kw] = await ctx.db
						.select({
							id: trackedKeyword.id,
							keyword: trackedKeyword.keyword,
							country: trackedKeyword.country,
							popularity: trackedKeyword.popularity,
							difficulty: trackedKeyword.difficulty,
							opportunity: trackedKeyword.opportunity,
							autocompletePosition: trackedKeyword.autocompletePosition,
							titleMatchCount: trackedKeyword.titleMatchCount,
							metricsUpdatedAt: trackedKeyword.metricsUpdatedAt,
						})
						.from(trackedKeyword)
						.where(
							and(
								eq(trackedKeyword.id, input.trackedKeywordId),
								eq(trackedKeyword.userId, userId),
							),
						)
						.limit(1);

					if (!kw) {
						throw new TRPCError({
							code: "NOT_FOUND",
							message: "Tracked keyword not found",
						});
					}

					return kw;
				},
				CacheTTL.SINGLE_PAGE,
			);
		}),

	/**
	 * Get stored metrics for ALL tracked keywords of an app, sorted by opportunity score.
	 */
	getAppKeywordMetrics: protectedProcedure
		.input(z.object({ trackedAppId: z.string() }))
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			return ctx.cache.getOrSet(
				CacheKeys.analysisAppMetrics(userId, input.trackedAppId),
				async () => {
					const [app] = await ctx.db
						.select({ id: trackedApp.id })
						.from(trackedApp)
						.where(
							and(
								eq(trackedApp.id, input.trackedAppId),
								eq(trackedApp.userId, userId),
							),
						)
						.limit(1);

					if (!app) {
						throw new TRPCError({
							code: "NOT_FOUND",
							message: "App not found",
						});
					}

					return ctx.db
						.select({
							id: trackedKeyword.id,
							keyword: trackedKeyword.keyword,
							country: trackedKeyword.country,
							isActive: trackedKeyword.isActive,
							popularity: trackedKeyword.popularity,
							difficulty: trackedKeyword.difficulty,
							opportunity: trackedKeyword.opportunity,
							autocompletePosition: trackedKeyword.autocompletePosition,
							titleMatchCount: trackedKeyword.titleMatchCount,
							metricsUpdatedAt: trackedKeyword.metricsUpdatedAt,
						})
						.from(trackedKeyword)
						.where(
							and(
								eq(trackedKeyword.trackedAppId, input.trackedAppId),
								eq(trackedKeyword.userId, userId),
							),
						)
						.orderBy(
							desc(trackedKeyword.opportunity),
							asc(trackedKeyword.keyword),
						);
				},
				CacheTTL.SINGLE_PAGE,
			);
		}),

	/**
	 * Get scored keyword suggestions for an app, sorted by opportunity score.
	 */
	getScoredSuggestions: protectedProcedure
		.input(
			z.object({
				trackedAppId: z.string(),
				country: z.string().length(2).default("US"),
				limit: z.number().int().min(1).max(100).default(50),
			}),
		)
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			return ctx.cache.getOrSet(
				CacheKeys.analysisScoredSuggestions(
					userId,
					input.trackedAppId,
					input.country,
				),
				async () => {
					const [app] = await ctx.db
						.select({ id: trackedApp.id })
						.from(trackedApp)
						.where(
							and(
								eq(trackedApp.id, input.trackedAppId),
								eq(trackedApp.userId, userId),
							),
						)
						.limit(1);

					if (!app) {
						throw new TRPCError({
							code: "NOT_FOUND",
							message: "App not found",
						});
					}

					return ctx.db
						.select({
							id: keywordSuggestion.id,
							keyword: keywordSuggestion.keyword,
							country: keywordSuggestion.country,
							source: keywordSuggestion.source,
							sourceAppId: keywordSuggestion.sourceAppId,
							popularity: keywordSuggestion.popularity,
							difficulty: keywordSuggestion.difficulty,
							opportunity: keywordSuggestion.opportunity,
							metricsUpdatedAt: keywordSuggestion.metricsUpdatedAt,
							createdAt: keywordSuggestion.createdAt,
						})
						.from(keywordSuggestion)
						.where(
							and(
								eq(keywordSuggestion.trackedAppId, input.trackedAppId),
								eq(keywordSuggestion.country, input.country.toUpperCase()),
								eq(keywordSuggestion.store, STORE.APP_STORE),
								isNotNull(keywordSuggestion.opportunity),
							),
						)
						.orderBy(
							desc(keywordSuggestion.opportunity),
							asc(keywordSuggestion.keyword),
						)
						.limit(input.limit);
				},
				CacheTTL.SINGLE_PAGE,
			);
		}),

	/**
	 * Compute and persist metrics for a single tracked keyword.
	 * Calls Apple autocomplete + iTunes search APIs.
	 */
	analyseKeyword: protectedProcedure
		.input(z.object({ trackedKeywordId: z.string() }))
		.mutation(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			const [kw] = await ctx.db
				.select({
					id: trackedKeyword.id,
					keyword: trackedKeyword.keyword,
					country: trackedKeyword.country,
					trackedAppId: trackedKeyword.trackedAppId,
				})
				.from(trackedKeyword)
				.where(
					and(
						eq(trackedKeyword.id, input.trackedKeywordId),
						eq(trackedKeyword.userId, userId),
					),
				)
				.limit(1);

			if (!kw) {
				throw new TRPCError({
					code: "NOT_FOUND",
					message: "Tracked keyword not found",
				});
			}

			const metrics = await computeMetrics(kw.keyword, kw.country);

			await ctx.db
				.update(trackedKeyword)
				.set({
					popularity: metrics.popularity,
					difficulty: metrics.difficulty,
					opportunity: metrics.opportunity,
					metricsUpdatedAt: new Date(),
				})
				.where(eq(trackedKeyword.id, kw.id));

			await ctx.cache.invalidate(
				CacheKeys.analysisKeywordMetrics(input.trackedKeywordId),
			);
			await ctx.cache.invalidate(
				CacheKeys.analysisAppMetrics(userId, kw.trackedAppId),
			);

			return { ...metrics, keyword: kw.keyword, country: kw.country };
		}),

	/**
	 * Compute and persist metrics for ALL active tracked keywords of an app.
	 * Rate-limited (800ms between calls to avoid Apple rate limits).
	 * Returns summary stats.
	 */
	analyseAllForApp: protectedProcedure
		.input(z.object({ trackedAppId: z.string() }))
		.mutation(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			const [app] = await ctx.db
				.select({ id: trackedApp.id })
				.from(trackedApp)
				.where(
					and(
						eq(trackedApp.id, input.trackedAppId),
						eq(trackedApp.userId, userId),
					),
				)
				.limit(1);

			if (!app) {
				throw new TRPCError({ code: "NOT_FOUND", message: "App not found" });
			}

			const keywords = await ctx.db
				.select({
					id: trackedKeyword.id,
					keyword: trackedKeyword.keyword,
					country: trackedKeyword.country,
				})
				.from(trackedKeyword)
				.where(
					and(
						eq(trackedKeyword.trackedAppId, input.trackedAppId),
						eq(trackedKeyword.isActive, true),
					),
				);

			let processed = 0;
			const allMetrics: KeywordMetrics[] = [];

			for (const kw of keywords) {
				const metrics = await computeMetrics(kw.keyword, kw.country);

				await ctx.db
					.update(trackedKeyword)
					.set({
						popularity: metrics.popularity,
						difficulty: metrics.difficulty,
						opportunity: metrics.opportunity,
						metricsUpdatedAt: new Date(),
					})
					.where(eq(trackedKeyword.id, kw.id));

				await ctx.cache.invalidate(CacheKeys.analysisKeywordMetrics(kw.id));

				allMetrics.push(metrics);
				processed++;

				if (processed < keywords.length) {
					await new Promise((r) => setTimeout(r, 800));
				}
			}

			await ctx.cache.invalidate(
				CacheKeys.analysisAppMetrics(userId, input.trackedAppId),
			);

			const avgPopularity =
				allMetrics.length > 0
					? Math.round(
							allMetrics.reduce((s, m) => s + m.popularity, 0) /
								allMetrics.length,
						)
					: null;
			const avgDifficulty =
				allMetrics.length > 0
					? Math.round(
							allMetrics.reduce((s, m) => s + m.difficulty, 0) /
								allMetrics.length,
						)
					: null;

			return {
				processed,
				avgPopularity,
				avgDifficulty,
			};
		}),

	/**
	 * Compute and persist metrics for all unscored / stale keyword suggestions of an app.
	 * A suggestion is considered stale if metricsUpdatedAt is older than 7 days.
	 */
	scoreSuggestions: protectedProcedure
		.input(z.object({ trackedAppId: z.string() }))
		.mutation(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			const [app] = await ctx.db
				.select({ id: trackedApp.id })
				.from(trackedApp)
				.where(
					and(
						eq(trackedApp.id, input.trackedAppId),
						eq(trackedApp.userId, userId),
					),
				)
				.limit(1);

			if (!app) {
				throw new TRPCError({ code: "NOT_FOUND", message: "App not found" });
			}

			const sevenDaysAgo = new Date();
			sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

			const suggestions = await ctx.db
				.select({
					id: keywordSuggestion.id,
					keyword: keywordSuggestion.keyword,
					country: keywordSuggestion.country,
					metricsUpdatedAt: keywordSuggestion.metricsUpdatedAt,
				})
				.from(keywordSuggestion)
				.where(eq(keywordSuggestion.trackedAppId, input.trackedAppId));

			const stale = suggestions.filter(
				(s) => !s.metricsUpdatedAt || s.metricsUpdatedAt < sevenDaysAgo,
			);

			let scored = 0;

			for (const suggestion of stale) {
				const metrics = await computeMetrics(
					suggestion.keyword,
					suggestion.country,
				);

				await ctx.db
					.update(keywordSuggestion)
					.set({
						popularity: metrics.popularity,
						difficulty: metrics.difficulty,
						opportunity: metrics.opportunity,
						metricsUpdatedAt: new Date(),
					})
					.where(eq(keywordSuggestion.id, suggestion.id));

				scored++;

				if (scored < stale.length) {
					await new Promise((r) => setTimeout(r, 800));
				}
			}

			if (scored > 0) {
				const countries = [...new Set(stale.map((s) => s.country))];
				for (const country of countries) {
					await ctx.cache.invalidate(
						CacheKeys.analysisScoredSuggestions(
							userId,
							input.trackedAppId,
							country,
						),
					);
				}
			}

			const avgRow = await ctx.db
				.select({
					avgOpportunity: avg(keywordSuggestion.opportunity),
				})
				.from(keywordSuggestion)
				.where(
					and(
						eq(keywordSuggestion.trackedAppId, input.trackedAppId),
						isNotNull(keywordSuggestion.opportunity),
					),
				);

			return {
				scored,
				avgOpportunity: avgRow[0]?.avgOpportunity
					? Math.round(Number(avgRow[0].avgOpportunity))
					: null,
			};
		}),
});
