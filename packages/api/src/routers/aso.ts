/**
 * ASO Router
 *
 * iTunes Search API wrapper — no DB writes, just fetch + return.
 * Search results are cached in KV with a 6h TTL.
 */

import { CacheKeys, CacheTTL } from "@kairiq-monorepo/cache";
import { ITunesSearchAPI } from "@kairiq-monorepo/scraper";
import { z } from "zod";
import { protectedProcedure, router } from "../trpc";

const itunesApi = new ITunesSearchAPI();

export interface AppSearchResult {
	position: number;
	appId: string;
	appName: string;
	appStoreUrl: string;
	iconUrl: string;
	developerName: string;
	category: string;
	averageRating: number | null;
	ratingCount: number;
	price: number;
	formattedPrice?: string;
	bundleId: string;
}

export const asoRouter = router({
	/**
	 * Search the App Store for a keyword.
	 * Returns normalized AppSearchResult[] with position, rating, icon, etc.
	 * Results are cached in KV for 6 hours.
	 */
	searchApps: protectedProcedure
		.input(
			z.object({
				term: z.string().min(1).max(200),
				country: z.string().length(2).default("US"),
				limit: z.number().int().min(1).max(200).default(200),
			}),
		)
		.query(async ({ ctx, input }) => {
			const cacheKey = CacheKeys.searchResults(
				input.term.toLowerCase().trim(),
				input.country.toUpperCase(),
			);

			return ctx.cache.getOrSet<{
				term: string;
				country: string;
				results: AppSearchResult[];
				totalResults: number;
				cachedAt?: string;
			}>(
				cacheKey,
				async () => {
					const result = await itunesApi.search(
						input.term.toLowerCase().trim(),
						input.country.toUpperCase(),
						input.limit,
					);

					if (result.status !== "ok") {
						return {
							term: input.term,
							country: input.country.toUpperCase(),
							results: [],
							totalResults: 0,
						};
					}

					const results: AppSearchResult[] = result.results.map((app, idx) => ({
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

					return {
						term: input.term,
						country: input.country.toUpperCase(),
						results,
						totalResults: result.totalResults,
					};
				},
				CacheTTL.SEARCH_RESULTS,
			);
		}),
});
