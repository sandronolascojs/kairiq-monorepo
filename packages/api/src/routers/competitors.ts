/**
 * Competitors Router
 *
 * Manages competitor apps that a user wants to track and compare against.
 */

import { CacheKeys, CacheTTL } from "@kairiq-monorepo/cache";
import { competitorApp } from "@kairiq-monorepo/db/schema/competitor-apps";
import { STORE } from "@kairiq-monorepo/types";
import { TRPCError } from "@trpc/server";
import { and, count, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { protectedProcedure, router } from "../trpc";

const PAGE_SIZE = 10;

export const competitorsRouter = router({
	/**
	 * List paginated competitors for the current user.
	 */
	list: protectedProcedure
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
				CacheKeys.competitorsList(userId, page, limit),
				async () => {
					const offset = (page - 1) * limit;

					const items = await ctx.db
						.select({
							id: competitorApp.id,
							appId: competitorApp.storeAppId,
							appName: competitorApp.appName,
							developerName: competitorApp.developerName,
							iconUrl: competitorApp.iconUrl,
							category: competitorApp.category,
							country: competitorApp.country,
							appStoreUrl: competitorApp.appStoreUrl,
							createdAt: competitorApp.createdAt,
						})
						.from(competitorApp)
						.where(
							and(
								eq(competitorApp.userId, userId),
								eq(competitorApp.store, STORE.APP_STORE),
							),
						)
						.orderBy(desc(competitorApp.createdAt))
						.limit(limit)
						.offset(offset);

					const [countRow] = await ctx.db
						.select({ total: count() })
						.from(competitorApp)
						.where(
							and(
								eq(competitorApp.userId, userId),
								eq(competitorApp.store, STORE.APP_STORE),
							),
						);

					const total = Number(countRow?.total ?? 0);

					return {
						items,
						total,
						page,
						totalPages: Math.ceil(total / limit),
					};
				},
				CacheTTL.USER_DATA,
			);
		}),

	/**
	 * Save an app as a competitor (from a search result or store detail page).
	 */
	createFromSearchResult: protectedProcedure
		.input(
			z.object({
				appId: z.string().min(1),
				appName: z.string().min(1),
				appStoreUrl: z.string().url(),
				iconUrl: z.string().url(),
				developerName: z.string().min(1),
				category: z.string().optional(),
				country: z.string().length(2).default("US"),
			}),
		)
		.mutation(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			const [existing] = await ctx.db
				.select({ id: competitorApp.id })
				.from(competitorApp)
				.where(
					and(
						eq(competitorApp.userId, userId),
						eq(competitorApp.storeAppId, input.appId),
						eq(competitorApp.store, STORE.APP_STORE),
					),
				)
				.limit(1);

			if (existing) {
				return { id: existing.id, created: false };
			}

			const [inserted] = await ctx.db
				.insert(competitorApp)
				.values({
					userId,
					storeAppId: input.appId,
					store: STORE.APP_STORE,
					appName: input.appName,
					appStoreUrl: input.appStoreUrl,
					iconUrl: input.iconUrl,
					developerName: input.developerName,
					category: input.category ?? null,
					country: input.country.toUpperCase(),
				})
				.returning({ id: competitorApp.id });

			if (!inserted) {
				throw new TRPCError({
					code: "INTERNAL_SERVER_ERROR",
					message: "Failed to create competitor",
				});
			}

			await ctx.cache.invalidatePrefix(`competitors:list:${userId}:`);

			return { id: inserted.id, created: true };
		}),

	/**
	 * Delete a competitor from the user's list.
	 */
	delete: protectedProcedure
		.input(z.object({ id: z.string() }))
		.mutation(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;

			const [deleted] = await ctx.db
				.delete(competitorApp)
				.where(
					and(eq(competitorApp.id, input.id), eq(competitorApp.userId, userId)),
				)
				.returning({ id: competitorApp.id });

			if (!deleted) {
				throw new TRPCError({
					code: "NOT_FOUND",
					message: "Competitor not found",
				});
			}

			await ctx.cache.invalidatePrefix(`competitors:list:${userId}:`);

			return { success: true };
		}),
});
