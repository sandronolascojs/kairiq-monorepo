/**
 * Suggestions Router
 *
 * Keyword suggestions for tracked apps, plus competitor keyword intelligence.
 */

import { CacheKeys, CacheTTL } from "@kairiq-monorepo/cache";
import { keywordAppRanking } from "@kairiq-monorepo/db/schema/keyword-app-rankings";
import { keywordSuggestion } from "@kairiq-monorepo/db/schema/keyword-suggestions";
import { trackedApp } from "@kairiq-monorepo/db/schema/tracked-apps";
import { STORE } from "@kairiq-monorepo/types";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { protectedProcedure, router } from "../trpc";

export const suggestionsRouter = router({
	listForApp: protectedProcedure
		.input(
			z.object({
				trackedAppId: z.string(),
				country: z.string().length(2).default("US"),
			}),
		)
		.query(async ({ ctx, input }) => {
			return ctx.cache.getOrSet(
				CacheKeys.suggestionsForApp(input.trackedAppId, input.country),
				async () =>
					ctx.db
						.select({
							id: keywordSuggestion.id,
							keyword: keywordSuggestion.keyword,
							country: keywordSuggestion.country,
							source: keywordSuggestion.source,
							sourceAppId: keywordSuggestion.sourceAppId,
							popularity: keywordSuggestion.popularity,
							difficulty: keywordSuggestion.difficulty,
							opportunity: keywordSuggestion.opportunity,
							createdAt: keywordSuggestion.createdAt,
						})
						.from(keywordSuggestion)
						.where(
							and(
								eq(keywordSuggestion.trackedAppId, input.trackedAppId),
								eq(keywordSuggestion.country, input.country.toUpperCase()),
								eq(keywordSuggestion.store, STORE.APP_STORE),
							),
						)
						.orderBy(
							desc(keywordSuggestion.opportunity),
							asc(keywordSuggestion.keyword),
						),
				CacheTTL.SINGLE_PAGE,
			);
		}),

	getCompetitorKeywords: protectedProcedure
		.input(
			z.object({
				competitorAppId: z.string(),
			}),
		)
		.query(async ({ ctx, input }) => {
			return ctx.cache.getOrSet(
				CacheKeys.competitorKeywords(input.competitorAppId),
				async () => {
					const rows = await ctx.db
						.select({
							keyword: keywordAppRanking.keyword,
							country: keywordAppRanking.country,
							position: keywordAppRanking.position,
							scrapedAt: keywordAppRanking.scrapedAt,
						})
						.from(keywordAppRanking)
						.where(
							and(
								eq(keywordAppRanking.storeAppId, input.competitorAppId),
								eq(keywordAppRanking.store, STORE.APP_STORE),
							),
						)
						.orderBy(
							asc(keywordAppRanking.position),
							desc(keywordAppRanking.scrapedAt),
						);

					return rows.map((r) => ({
						keyword: r.keyword,
						country: r.country,
						position: r.position,
						lastChecked: r.scrapedAt,
					}));
				},
				CacheTTL.SINGLE_PAGE,
			);
		}),

	getKeywordOverlap: protectedProcedure
		.input(
			z.object({
				competitorAppId: z.string(),
			}),
		)
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			return ctx.cache.getOrSet(
				CacheKeys.competitorOverlap(userId, input.competitorAppId),
				async () => {
					const competitorKeywords = await ctx.db
						.select({
							keyword: keywordAppRanking.keyword,
							country: keywordAppRanking.country,
							position: keywordAppRanking.position,
						})
						.from(keywordAppRanking)
						.where(
							and(
								eq(keywordAppRanking.storeAppId, input.competitorAppId),
								eq(keywordAppRanking.store, STORE.APP_STORE),
							),
						);

					if (competitorKeywords.length === 0) return [];

					const userApps = await ctx.db
						.select({
							id: trackedApp.id,
							appName: trackedApp.appName,
							storeAppId: trackedApp.storeAppId,
						})
						.from(trackedApp)
						.where(
							and(
								eq(trackedApp.userId, userId),
								eq(trackedApp.isArchived, false),
							),
						);

					if (userApps.length === 0) return [];

					const userAppStoreIds = userApps.map((a) => a.storeAppId);
					const competitorKwSet = new Set(
						competitorKeywords.map((k) => `${k.keyword}::${k.country}`),
					);

					const userRankings = await ctx.db
						.select({
							keyword: keywordAppRanking.keyword,
							country: keywordAppRanking.country,
							storeAppId: keywordAppRanking.storeAppId,
							position: keywordAppRanking.position,
						})
						.from(keywordAppRanking)
						.where(
							and(
								inArray(keywordAppRanking.storeAppId, userAppStoreIds),
								eq(keywordAppRanking.store, STORE.APP_STORE),
							),
						);

					const overlap: Array<{
						keyword: string;
						country: string;
						trackedAppName: string;
						yourPosition: number | null;
						competitorPosition: number | null;
					}> = [];

					for (const ur of userRankings) {
						const key = `${ur.keyword}::${ur.country}`;
						if (!competitorKwSet.has(key)) continue;

						const competitorPos = competitorKeywords.find(
							(c) => c.keyword === ur.keyword && c.country === ur.country,
						);

						const userApp = userApps.find(
							(a) => a.storeAppId === ur.storeAppId,
						);

						overlap.push({
							keyword: ur.keyword,
							country: ur.country,
							trackedAppName: userApp?.appName ?? ur.storeAppId,
							yourPosition: ur.position,
							competitorPosition: competitorPos?.position ?? null,
						});
					}

					return overlap.sort(
						(a, b) => (a.yourPosition ?? 999) - (b.yourPosition ?? 999),
					);
				},
				CacheTTL.SINGLE_PAGE,
			);
		}),

	autocomplete: protectedProcedure
		.input(
			z.object({
				term: z.string().min(1).max(100),
				country: z.string().length(2).default("US"),
			}),
		)
		.query(async ({ ctx, input }) => {
			return ctx.cache.getOrSet(
				CacheKeys.autocomplete(input.term, input.country),
				async () => {
					const url = `https://search.itunes.apple.com/WebObjects/MZSearchHints.woa/wa/hints?clientApplication=Software&term=${encodeURIComponent(input.term)}&country=${input.country.toUpperCase()}`;

					try {
						const res = await fetch(url, {
							signal: AbortSignal.timeout(8_000),
						});
						if (!res.ok) return { suggestions: [] };
						const data = (await res.json()) as {
							hints?: Array<{ term: string }>;
						};
						const suggestions = data.hints?.map((h) => h.term) ?? [];
						return { suggestions };
					} catch {
						return { suggestions: [] };
					}
				},
				CacheTTL.AUTOCOMPLETE,
			);
		}),

	generateForApp: protectedProcedure
		.input(
			z.object({
				trackedAppId: z.string(),
				country: z.string().length(2).default("US"),
			}),
		)
		.mutation(async ({ ctx, input }) => {
			await ctx.cache.invalidate(
				CacheKeys.suggestionsForApp(input.trackedAppId, input.country),
			);
			return { generated: 0 };
		}),
});
