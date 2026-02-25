/**
 * Tracking Router
 *
 * Rank tracking for tracked apps/keywords — view history,
 * get dashboard stats and recent rank changes.
 */

import { CacheKeys, CacheTTL } from "@kairiq-monorepo/cache";
import { keywordPositionHistory } from "@kairiq-monorepo/db/schema/keyword-position-history";
import { keywordSnapshot } from "@kairiq-monorepo/db/schema/keyword-snapshots";
import { trackedApp } from "@kairiq-monorepo/db/schema/tracked-apps";
import { trackedKeyword } from "@kairiq-monorepo/db/schema/tracked-keywords";
import { TRPCError } from "@trpc/server";
import { and, avg, count, desc, eq, gte, isNotNull } from "drizzle-orm";
import { z } from "zod";

import { protectedProcedure, router } from "../trpc";
import type { RankChangeType } from "./types";

const PAGE_SIZE = 10;

function toDateString(d: Date): string {
	return d.toISOString().slice(0, 10);
}

export const trackingRouter = router({
	/**
	 * Get rank snapshot history for a single tracked keyword.
	 */
	getHistory: protectedProcedure
		.input(
			z.object({
				trackedKeywordId: z.string(),
				limit: z.number().min(1).max(90).default(30),
			}),
		)
		.query(async ({ ctx, input }) => {
			return ctx.cache.getOrSet(
				CacheKeys.trackingHistory(
					ctx.session.user.id,
					input.trackedKeywordId,
					input.limit,
				),
				async () =>
					ctx.db
						.select({
							id: keywordSnapshot.id,
							checkedAt: keywordSnapshot.checkedAt,
							rankPosition: keywordSnapshot.rankPosition,
							previousRank: keywordSnapshot.previousRank,
							rankChange: keywordSnapshot.rankChange,
							popularity: keywordSnapshot.popularity,
							difficulty: keywordSnapshot.difficulty,
							opportunity: keywordSnapshot.opportunity,
						})
						.from(keywordSnapshot)
						.where(eq(keywordSnapshot.trackedKeywordId, input.trackedKeywordId))
						.orderBy(desc(keywordSnapshot.checkedAt))
						.limit(input.limit),
				CacheTTL.SINGLE_PAGE,
			);
		}),

	/**
	 * Get recent rank changes across all tracked apps for the current user.
	 */
	getRecentChanges: protectedProcedure
		.input(
			z
				.object({
					page: z.number().int().min(1).default(1),
					limit: z.number().int().min(1).max(50).default(PAGE_SIZE),
				})
				.optional(),
		)
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;
			const page = input?.page ?? 1;
			const limit = input?.limit ?? PAGE_SIZE;

			return ctx.cache.getOrSet(
				CacheKeys.trackingRecentChanges(userId, page),
				async () => {
					const offset = (page - 1) * limit;

					const rows = await ctx.db
						.select({
							keyword: keywordPositionHistory.keyword,
							country: keywordPositionHistory.country,
							position: keywordPositionHistory.position,
							previousPosition: keywordPositionHistory.previousPosition,
							changeType: keywordPositionHistory.changeType,
							snapshotDate: keywordPositionHistory.snapshotDate,
							appName: trackedApp.appName,
							trackedAppId: trackedApp.id,
						})
						.from(keywordPositionHistory)
						.innerJoin(
							trackedApp,
							eq(keywordPositionHistory.trackedAppId, trackedApp.id),
						)
						.where(
							and(
								eq(trackedApp.userId, userId),
								eq(trackedApp.isArchived, false),
							),
						)
						.orderBy(desc(keywordPositionHistory.snapshotDate))
						.limit(limit)
						.offset(offset);

					const [countRow] = await ctx.db
						.select({ total: count() })
						.from(keywordPositionHistory)
						.innerJoin(
							trackedApp,
							eq(keywordPositionHistory.trackedAppId, trackedApp.id),
						)
						.where(
							and(
								eq(trackedApp.userId, userId),
								eq(trackedApp.isArchived, false),
							),
						);

					const total = Number(countRow?.total ?? 0);

					return {
						items: rows.map((r) => ({
							keyword: r.keyword,
							country: r.country,
							appName: r.appName,
							appId: r.trackedAppId,
							currentRank: r.position,
							previousRank: r.previousPosition,
							changeType: (r.changeType?.toUpperCase() ??
								"STABLE") as RankChangeType,
							checkedAt: r.snapshotDate,
							keywordId: r.trackedAppId,
						})),
						total,
						page,
						totalPages: Math.ceil(total / limit),
					};
				},
				CacheTTL.SINGLE_PAGE,
			);
		}),

	/**
	 * Dashboard stats for the current user.
	 */
	getDashboardStats: protectedProcedure.query(async ({ ctx }) => {
		const userId = ctx.session.user.id;

		return ctx.cache.getOrSet(
			CacheKeys.trackingDashboard(userId),
			async () => {
				const [appCountRow] = await ctx.db
					.select({ total: count() })
					.from(trackedApp)
					.where(
						and(
							eq(trackedApp.userId, userId),
							eq(trackedApp.isArchived, false),
						),
					);

				const [kwCountRow] = await ctx.db
					.select({ total: count() })
					.from(trackedKeyword)
					.where(
						and(
							eq(trackedKeyword.userId, userId),
							eq(trackedKeyword.isActive, true),
						),
					);

				const sevenDaysAgo = new Date();
				sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
				const sevenDaysAgoStr = toDateString(sevenDaysAgo);

				const [avgRankRow] = await ctx.db
					.select({ avg: avg(keywordPositionHistory.position) })
					.from(keywordPositionHistory)
					.innerJoin(
						trackedApp,
						eq(keywordPositionHistory.trackedAppId, trackedApp.id),
					)
					.where(
						and(
							eq(trackedApp.userId, userId),
							isNotNull(keywordPositionHistory.position),
							gte(keywordPositionHistory.snapshotDate, sevenDaysAgoStr),
						),
					);

				const todayStr = toDateString(new Date());

				const todayRows = await ctx.db
					.select({
						changeType: keywordPositionHistory.changeType,
						cnt: count(),
					})
					.from(keywordPositionHistory)
					.innerJoin(
						trackedApp,
						eq(keywordPositionHistory.trackedAppId, trackedApp.id),
					)
					.where(
						and(
							eq(trackedApp.userId, userId),
							eq(keywordPositionHistory.snapshotDate, todayStr),
						),
					)
					.groupBy(keywordPositionHistory.changeType);

				const todayMap: Record<string, number> = {};
				for (const row of todayRows) {
					if (row.changeType)
						todayMap[row.changeType.toUpperCase()] = Number(row.cnt);
				}

				const avgRankRaw = avgRankRow?.avg;
				const avgRank = avgRankRaw ? Math.round(Number(avgRankRaw)) : null;

				return {
					totalTrackedApps: Number(appCountRow?.total ?? 0),
					totalActiveKeywords: Number(kwCountRow?.total ?? 0),
					avgLatestRank: avgRank,
					improvedToday: todayMap["IMPROVED"] ?? 0,
					droppedToday: todayMap["DROPPED"] ?? 0,
					notFoundToday: todayMap["LOST"] ?? 0,
				};
			},
			CacheTTL.SINGLE_PAGE,
		);
	}),

	/**
	 * Manual single-keyword tracking trigger stub — actual tracking runs via CF Queues.
	 */
	runForKeyword: protectedProcedure
		.input(z.object({ trackedKeywordId: z.string() }))
		.mutation(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			const [kw] = await ctx.db
				.select({ id: trackedKeyword.id, keyword: trackedKeyword.keyword })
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

			// Actual tracking is queued — return stub
			return { id: kw.id, keyword: kw.keyword, success: true };
		}),

	/**
	 * Manual tracking trigger stub — actual tracking runs via CF Queues.
	 */
	runForApp: protectedProcedure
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
				.select({ id: trackedKeyword.id, keyword: trackedKeyword.keyword })
				.from(trackedKeyword)
				.where(
					and(
						eq(trackedKeyword.trackedAppId, input.trackedAppId),
						eq(trackedKeyword.isActive, true),
					),
				);

			return keywords.map((kw) => ({
				id: kw.id,
				keyword: kw.keyword,
				success: true,
			}));
		}),
});
