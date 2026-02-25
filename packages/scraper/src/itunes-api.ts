/**
 * iTunes Search API Client
 *
 * Public API — up to 200 results per keyword search. No auth required.
 * Rate limit: ~20 calls/minute.
 *
 * RETRY POLICY:
 *   - On rate limit (429): exponential backoff, NEVER gives up.
 *     If max retries hit, returns "rate_limited" status so the caller
 *     can re-queue the job and try later.
 *   - On error: retries with backoff up to maxRetries, then returns error.
 *
 * API Docs: https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/
 */
import {
	ITUNES_SEARCH_LIMIT,
	SCRAPER_MAX_RETRIES_BEFORE_REQUEUE,
	SCRAPER_RETRY_BASE_DELAY_MS,
	SCRAPER_RETRY_MAX_DELAY_MS,
} from "@kairiq-monorepo/types";
import { jitter, sleep } from "./utils";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ITunesApp {
	trackId: number;
	trackName: string;
	bundleId: string;
	artistName: string;
	artistId: number;
	primaryGenreName: string;
	primaryGenreId: number;
	genres: string[];
	genreIds: string[];
	price: number;
	currency: string;
	formattedPrice: string;
	description: string;
	releaseDate: string;
	currentVersionReleaseDate: string;
	version: string;
	averageUserRating: number;
	averageUserRatingForCurrentVersion: number;
	userRatingCount: number;
	userRatingCountForCurrentVersion: number;
	artworkUrl60: string;
	artworkUrl100: string;
	artworkUrl512: string;
	screenshotUrls: string[];
	ipadScreenshotUrls: string[];
	minimumOsVersion: string;
	fileSizeBytes: string;
	contentAdvisoryRating: string;
	trackViewUrl: string;
	sellerName: string;
	sellerUrl?: string;
	releaseNotes?: string;
	languageCodesISO2A: string[];
	supportedDevices: string[];
}

export interface ITunesSearchResponse {
	resultCount: number;
	results: ITunesApp[];
}

export type ITunesSearchStatus = "ok" | "error" | "rate_limited" | "no_results";

export interface ITunesSearchResult {
	keyword: string;
	country: string;
	status: ITunesSearchStatus;
	totalResults: number;
	results: ITunesApp[];
	scrapedAt: Date;
	errorMessage?: string;
	/** Number of retry attempts made */
	attempts: number;
}

// ─── API Client ────────────────────────────────────────────────────────────────

export class ITunesSearchAPI {
	private baseUrl = "https://itunes.apple.com";

	/**
	 * Search for apps by keyword.
	 *
	 * Retries aggressively on rate limit — uses exponential backoff with cap.
	 * Returns "rate_limited" only after SCRAPER_MAX_RETRIES_BEFORE_REQUEUE attempts,
	 * signaling the caller to re-queue the job for later.
	 */
	async search(
		keyword: string,
		country = "US",
		limit = ITUNES_SEARCH_LIMIT,
	): Promise<ITunesSearchResult> {
		const url =
			`${this.baseUrl}/search?` +
			`term=${encodeURIComponent(keyword)}&` +
			"entity=software&" +
			`limit=${Math.min(200, Math.max(1, limit))}&` +
			`country=${country.toLowerCase()}`;

		let lastErr: Error | null = null;
		const maxRetries = SCRAPER_MAX_RETRIES_BEFORE_REQUEUE;

		for (let attempt = 1; attempt <= maxRetries; attempt++) {
			try {
				const response = await fetch(url, {
					headers: {
						"User-Agent":
							"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
						Accept: "application/json",
					},
					signal: AbortSignal.timeout(30_000),
				});

				if (response.status === 429) {
					// Rate limited — exponential backoff, capped
					const delay = Math.min(
						SCRAPER_RETRY_BASE_DELAY_MS * 2 ** (attempt - 1),
						SCRAPER_RETRY_MAX_DELAY_MS,
					);
					const wait = delay + jitter(3000, 1500);
					console.error(
						`  [iTunes API 429] "${keyword}" [${country}] attempt ${attempt}/${maxRetries} — sleeping ${(wait / 1000).toFixed(0)}s`,
					);
					await sleep(wait);
					continue;
				}

				if (!response.ok) {
					throw new Error(`HTTP ${response.status}: ${response.statusText}`);
				}

				const data = (await response.json()) as ITunesSearchResponse;

				if (data.resultCount === 0) {
					return {
						keyword,
						country,
						status: "no_results",
						totalResults: 0,
						results: [],
						scrapedAt: new Date(),
						attempts: attempt,
					};
				}

				return {
					keyword,
					country,
					status: "ok",
					totalResults: data.resultCount,
					results: data.results,
					scrapedAt: new Date(),
					attempts: attempt,
				};
			} catch (err) {
				lastErr = err instanceof Error ? err : new Error(String(err));

				if (attempt < maxRetries) {
					const delay = Math.min(
						SCRAPER_RETRY_BASE_DELAY_MS * 2 ** (attempt - 1),
						SCRAPER_RETRY_MAX_DELAY_MS,
					);
					const wait = delay + jitter(2000, 1000);
					console.error(
						`  [iTunes API error] "${keyword}" [${country}] attempt ${attempt}/${maxRetries}: ${lastErr.message} — retrying in ${(wait / 1000).toFixed(0)}s`,
					);
					await sleep(wait);
				}
			}
		}

		// All retries exhausted — signal caller to re-queue
		return {
			keyword,
			country,
			status: lastErr ? "error" : "rate_limited",
			totalResults: 0,
			results: [],
			scrapedAt: new Date(),
			errorMessage:
				lastErr?.message ?? "Rate limit: max retries reached, re-queue job",
			attempts: maxRetries,
		};
	}

	/**
	 * Lookup app by ID
	 */
	async lookup(
		appId: string | number,
		country = "US",
	): Promise<ITunesApp | null> {
		const url = `${this.baseUrl}/lookup?id=${appId}&country=${country.toLowerCase()}&entity=software`;

		try {
			const response = await fetch(url, {
				headers: {
					"User-Agent":
						"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
					Accept: "application/json",
				},
				signal: AbortSignal.timeout(15_000),
			});

			if (!response.ok) return null;

			const data = (await response.json()) as ITunesSearchResponse;
			return data.results[0] ?? null;
		} catch (err) {
			console.error(
				`[iTunes API lookup error] ${appId}: ${err instanceof Error ? err.message : err}`,
			);
			return null;
		}
	}
}
