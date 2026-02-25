/**
 * Charts Router
 *
 * App Store top charts + chart position history for tracked apps.
 */

import { CacheTTL } from "@kairiq-monorepo/cache";
import { chartSnapshot } from "@kairiq-monorepo/db/schema/chart-snapshots";
import { ITunesSearchAPI } from "@kairiq-monorepo/scraper";
import { STORE } from "@kairiq-monorepo/types";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { protectedProcedure, router } from "../trpc";
import type { ChartEntry } from "./types";

const itunesApi = new ITunesSearchAPI();

// ─── iTunes RSS chart fetch ───────────────────────────────────────────────────

interface RssEntry {
	"im:name": { label: string };
	"im:artist": { label: string };
	"im:image": Array<{ label: string; attributes: { height: string } }>;
	id: { label: string; attributes: { "im:id": string; "im:bundleId": string } };
	link: { attributes: { href: string } };
	category: { attributes: { term: string } };
	"im:price": { label: string; attributes: { amount: string } };
	"im:releaseDate": { label: string };
}

async function fetchRssChart(
	type: "top-free" | "top-paid",
	country: string,
	limit = 100,
): Promise<RssEntry[]> {
	const feedType =
		type === "top-free" ? "topfreeapplications" : "toppaidapplications";
	const url = `https://itunes.apple.com/${country.toLowerCase()}/rss/${feedType}/limit=${limit}/json`;
	try {
		const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
		if (!res.ok) return [];
		const data = (await res.json()) as { feed?: { entry?: RssEntry[] } };
		return data.feed?.entry ?? [];
	} catch {
		return [];
	}
}

function rssToChartEntry(entry: RssEntry, position: number): ChartEntry {
	const appId = entry.id?.attributes?.["im:id"] ?? "";
	const price = Number.parseFloat(entry["im:price"]?.attributes?.amount ?? "0");
	const formattedPrice = price === 0 ? "Free" : `$${price.toFixed(2)}`;
	const image = entry["im:image"]?.[entry["im:image"].length - 1]?.label ?? "";

	return {
		position,
		id: appId,
		name: entry["im:name"]?.label ?? "",
		artistName: entry["im:artist"]?.label ?? "",
		artworkUrl100: image,
		url: entry.link?.attributes?.href ?? "",
		primaryGenreName: entry.category?.attributes?.term,
		averageRating: null,
		ratingCount: 0,
		price,
		formattedPrice,
		bundleId: entry.id?.attributes?.["im:bundleId"],
	};
}

// ─── Enrich entries with iTunes batch lookup ──────────────────────────────────

async function enrichEntries(
	entries: ChartEntry[],
	country: string,
): Promise<ChartEntry[]> {
	return Promise.all(
		entries.map(async (entry) => {
			try {
				const app = await itunesApi.lookup(entry.id, country);
				if (!app) return entry;
				return {
					...entry,
					averageRating: app.averageUserRating ?? null,
					ratingCount: app.userRatingCount ?? 0,
					price: app.price ?? entry.price,
					formattedPrice: app.formattedPrice ?? entry.formattedPrice,
					version: app.version,
					releaseDate: app.releaseDate,
					currentVersionReleaseDate: app.currentVersionReleaseDate,
					description: app.description,
					releaseNotes: app.releaseNotes,
					sellerName: app.sellerName,
					sellerUrl: app.sellerUrl,
					fileSizeBytes: app.fileSizeBytes,
					contentAdvisoryRating: app.contentAdvisoryRating,
					minimumOsVersion: app.minimumOsVersion,
					languageCodesISO2A: app.languageCodesISO2A,
					screenshotUrls: app.screenshotUrls,
					ipadScreenshotUrls: app.ipadScreenshotUrls,
				};
			} catch {
				return entry;
			}
		}),
	);
}

export const chartsRouter = router({
	/**
	 * Get Top Free + Top Paid charts for a country.
	 * Cached for 1 hour.
	 */
	getTopCharts: protectedProcedure
		.input(z.object({ country: z.string().max(2).default("US") }))
		.query(async ({ ctx, input }) => {
			const country = (input.country || "US").toUpperCase();
			const cacheKey = `charts:top:${country}`;

			return ctx.cache.getOrSet<{
				country: string;
				topFree: ChartEntry[];
				topPaid: ChartEntry[];
				fetchedAt: string;
			}>(
				cacheKey,
				async () => {
					const [freeEntries, paidEntries] = await Promise.all([
						fetchRssChart("top-free", country, 100),
						fetchRssChart("top-paid", country, 100),
					]);

					const freeChartEntries = freeEntries.map((e, i) =>
						rssToChartEntry(e, i + 1),
					);
					const paidChartEntries = paidEntries.map((e, i) =>
						rssToChartEntry(e, i + 1),
					);

					// Enrich with iTunes lookup in parallel (best effort — 5 at a time)
					const BATCH_SIZE = 5;
					const enrichBatch = async (entries: ChartEntry[]) => {
						const result: ChartEntry[] = [];
						for (let i = 0; i < entries.length; i += BATCH_SIZE) {
							const batch = entries.slice(i, i + BATCH_SIZE);
							const enriched = await enrichEntries(batch, country);
							result.push(...enriched);
						}
						return result;
					};

					const [topFree, topPaid] = await Promise.all([
						enrichBatch(freeChartEntries),
						enrichBatch(paidChartEntries),
					]);

					return {
						country,
						topFree,
						topPaid,
						fetchedAt: new Date().toISOString(),
					};
				},
				CacheTTL.APP_METADATA, // 24h — charts update daily
			);
		}),

	/**
	 * Get chart position history for a specific tracked app.
	 */
	getHistory: protectedProcedure
		.input(
			z.object({
				appId: z.string(),
				chartType: z.enum(["top-free", "top-paid"]).default("top-free"),
				country: z.string().length(2).default("US"),
				limit: z.number().int().min(1).max(90).default(30),
			}),
		)
		.query(async ({ ctx, input }) => {
			const chartType =
				input.chartType === "top-free" ? "top_free" : "top_paid";

			return ctx.db
				.select({
					id: chartSnapshot.id,
					position: chartSnapshot.position,
					checkedAt: chartSnapshot.checkedAt,
					averageRating: chartSnapshot.averageRating,
					ratingCount: chartSnapshot.ratingCount,
					version: chartSnapshot.version,
				})
				.from(chartSnapshot)
				.where(
					and(
						eq(chartSnapshot.storeAppId, input.appId),
						eq(chartSnapshot.store, STORE.APP_STORE),
						eq(chartSnapshot.chartType, chartType as "top_free" | "top_paid"),
						eq(chartSnapshot.country, input.country.toUpperCase()),
					),
				)
				.orderBy(desc(chartSnapshot.checkedAt))
				.limit(input.limit);
		}),

	/**
	 * Manual chart snapshot trigger stub — actual snapshotting runs via CF Queues/Crons.
	 * Queues a full chart snapshot for all tracked apps.
	 */
	snapshotNow: protectedProcedure.mutation(async () => {
		// Actual chart snapshotting is queued — return stub
		return { queued: true };
	}),
});
