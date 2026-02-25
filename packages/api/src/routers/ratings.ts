/**
 * Ratings Router
 *
 * App Store rating snapshots — latest rating, star breakdown, history for charts.
 */

import { CacheKeys, CacheTTL } from "@kairiq-monorepo/cache";
import { appRatingSnapshot } from "@kairiq-monorepo/db/schema/app-rating-snapshots";
import { ITunesSearchAPI } from "@kairiq-monorepo/scraper";
import { STORE } from "@kairiq-monorepo/types";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { protectedProcedure, router } from "../trpc";

const itunesApi = new ITunesSearchAPI();

export const ratingsRouter = router({
	getLatest: protectedProcedure
		.input(
			z.object({
				appId: z.string(),
				country: z.string().length(2).default("US"),
			}),
		)
		.query(async ({ ctx, input }) => {
			return ctx.cache.getOrSet(
				CacheKeys.ratingsLatest(input.appId, input.country),
				async () => {
					const [snapshot] = await ctx.db
						.select()
						.from(appRatingSnapshot)
						.where(
							and(
								eq(appRatingSnapshot.storeAppId, input.appId),
								eq(appRatingSnapshot.store, STORE.APP_STORE),
								eq(appRatingSnapshot.country, input.country.toUpperCase()),
							),
						)
						.orderBy(desc(appRatingSnapshot.checkedAt))
						.limit(1);

					return snapshot ?? null;
				},
				CacheTTL.SINGLE_PAGE,
			);
		}),

	getHistory: protectedProcedure
		.input(
			z.object({
				appId: z.string(),
				country: z.string().length(2).default("US"),
				limit: z.number().int().min(1).max(90).default(30),
			}),
		)
		.query(async ({ ctx, input }) => {
			return ctx.cache.getOrSet(
				CacheKeys.ratingsHistory(input.appId, input.country, input.limit),
				async () =>
					ctx.db
						.select({
							id: appRatingSnapshot.id,
							checkedAt: appRatingSnapshot.checkedAt,
							averageRating: appRatingSnapshot.averageRating,
							ratingCount: appRatingSnapshot.ratingCount,
							currentVersionRating: appRatingSnapshot.currentVersionRating,
							currentVersionRatingCount:
								appRatingSnapshot.currentVersionRatingCount,
							stars1: appRatingSnapshot.stars1,
							stars2: appRatingSnapshot.stars2,
							stars3: appRatingSnapshot.stars3,
							stars4: appRatingSnapshot.stars4,
							stars5: appRatingSnapshot.stars5,
							version: appRatingSnapshot.version,
						})
						.from(appRatingSnapshot)
						.where(
							and(
								eq(appRatingSnapshot.storeAppId, input.appId),
								eq(appRatingSnapshot.store, STORE.APP_STORE),
								eq(appRatingSnapshot.country, input.country.toUpperCase()),
							),
						)
						.orderBy(desc(appRatingSnapshot.checkedAt))
						.limit(input.limit),
				CacheTTL.SINGLE_PAGE,
			);
		}),

	scrapeNow: protectedProcedure
		.input(
			z.object({
				appId: z.string(),
				country: z.string().length(2).default("US"),
			}),
		)
		.mutation(async ({ ctx, input }) => {
			const country = input.country.toUpperCase();

			const app = await itunesApi.lookup(input.appId, country);

			if (!app) {
				return null;
			}

			const snapshot = {
				storeAppId: input.appId,
				store: STORE.APP_STORE,
				country,
				averageRating: app.averageUserRating ?? null,
				ratingCount: app.userRatingCount ?? 0,
				currentVersionRating: app.averageUserRatingForCurrentVersion ?? null,
				currentVersionRatingCount: app.userRatingCountForCurrentVersion ?? null,
				version: app.version ?? null,
				checkedAt: new Date(),
			};

			const [inserted] = await ctx.db
				.insert(appRatingSnapshot)
				.values(snapshot)
				.onConflictDoUpdate({
					target: [
						appRatingSnapshot.storeAppId,
						appRatingSnapshot.store,
						appRatingSnapshot.country,
						appRatingSnapshot.checkedAt,
					],
					set: {
						averageRating: snapshot.averageRating,
						ratingCount: snapshot.ratingCount,
						currentVersionRating: snapshot.currentVersionRating,
						currentVersionRatingCount: snapshot.currentVersionRatingCount,
						version: snapshot.version,
					},
				})
				.returning();

			await ctx.cache.invalidate(
				CacheKeys.ratingsLatest(input.appId, input.country),
			);
			await ctx.cache.invalidate(CacheKeys.ratingsPrefix(input.appId));

			return inserted;
		}),
});
