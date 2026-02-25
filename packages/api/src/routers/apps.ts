/**
 * Apps Router
 *
 * tRPC procedures for tracked apps — list, get, create, archive.
 */

import { CacheKeys, CacheTTL } from "@kairiq-monorepo/cache";
import { STORE } from "@kairiq-monorepo/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { TrackedAppsRepository } from "../repositories/tracked-apps-repository";
import { TrackedAppsService } from "../services/tracked-apps-service";
import { protectedProcedure, router } from "../trpc";

const PAGE_SIZE = 12;

export const appsRouter = router({
	listAll: protectedProcedure.query(async ({ ctx }) => {
		const userId = ctx.session.user.id;
		return ctx.cache.getOrSet(
			CacheKeys.appsAll(userId),
			async () => {
				const repository = new TrackedAppsRepository(ctx.db);
				const service = new TrackedAppsService(repository);
				return service.listAll(userId);
			},
			CacheTTL.USER_DATA,
		);
	}),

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
				CacheKeys.appsList(userId, page, limit),
				async () => {
					const repository = new TrackedAppsRepository(ctx.db);
					const service = new TrackedAppsService(repository);
					return service.listPaginated(userId, page, limit);
				},
				CacheTTL.USER_DATA,
			);
		}),

	getById: protectedProcedure
		.input(z.object({ id: z.string() }))
		.query(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;
			return ctx.cache.getOrSet(
				CacheKeys.appsDetail(userId, input.id),
				async () => {
					const repository = new TrackedAppsRepository(ctx.db);
					const service = new TrackedAppsService(repository);
					try {
						return await service.getById(input.id, userId);
					} catch (error) {
						throw new TRPCError({
							code: "NOT_FOUND",
							message: "App not found",
						});
					}
				},
				CacheTTL.SINGLE_PAGE,
			);
		}),

	create: protectedProcedure
		.input(
			z.object({
				appId: z.string().min(1),
				country: z.string().length(2).default("US"),
			}),
		)
		.mutation(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;
			const repository = new TrackedAppsRepository(ctx.db);
			const service = new TrackedAppsService(repository);

			try {
				const result = await service.create(
					userId,
					input.appId,
					input.country,
					STORE.APP_STORE,
				);
				await ctx.cache.invalidate(CacheKeys.appsAll(userId));
				return result;
			} catch (error) {
				if (error instanceof Error) {
					throw new TRPCError({
						code: "NOT_FOUND",
						message: error.message,
					});
				}
				throw new TRPCError({
					code: "INTERNAL_SERVER_ERROR",
					message: "Failed to create app",
				});
			}
		}),

	getItunesDetail: protectedProcedure
		.input(
			z.object({
				appId: z.string(),
				country: z.string().length(2).default("US"),
			}),
		)
		.query(async ({ ctx, input }) => {
			return ctx.cache.getOrSet(
				CacheKeys.appsItunesDetail(input.appId, input.country),
				async () => {
					const repository = new TrackedAppsRepository(ctx.db);
					const service = new TrackedAppsService(repository);
					return service.getItunesDetail(input.appId, input.country);
				},
				CacheTTL.SINGLE_PAGE,
			);
		}),

	archive: protectedProcedure
		.input(z.object({ id: z.string() }))
		.mutation(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;
			const repository = new TrackedAppsRepository(ctx.db);
			const service = new TrackedAppsService(repository);

			try {
				const result = await service.archive(input.id, userId);
				await ctx.cache.invalidate(CacheKeys.appsAll(userId));
				await ctx.cache.invalidate(CacheKeys.appsDetail(userId, input.id));
				return result;
			} catch (error) {
				throw new TRPCError({ code: "NOT_FOUND", message: "App not found" });
			}
		}),

	unarchive: protectedProcedure
		.input(z.object({ id: z.string() }))
		.mutation(async ({ ctx, input }) => {
			const userId = ctx.session.user.id;
			const repository = new TrackedAppsRepository(ctx.db);
			const service = new TrackedAppsService(repository);

			try {
				const result = await service.unarchive(input.id, userId);
				await ctx.cache.invalidate(CacheKeys.appsAll(userId));
				await ctx.cache.invalidate(CacheKeys.appsDetail(userId, input.id));
				return result;
			} catch (error) {
				throw new TRPCError({ code: "NOT_FOUND", message: "App not found" });
			}
		}),

	listArchived: protectedProcedure.query(async ({ ctx }) => {
		const userId = ctx.session.user.id;
		return ctx.cache.getOrSet(
			`apps:archived:${userId}`,
			async () => {
				const repository = new TrackedAppsRepository(ctx.db);
				const service = new TrackedAppsService(repository);
				return service.listArchived(userId);
			},
			CacheTTL.USER_DATA,
		);
	}),
});
