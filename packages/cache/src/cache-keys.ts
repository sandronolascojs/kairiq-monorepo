/**
 * Cache Keys — Namespaced key builders for all cache domains.
 *
 * All keys follow the pattern: `<namespace>:<...segments>`
 * This makes prefix-based invalidation easy and predictable.
 *
 * Conventions:
 *   - All segments are lowercased
 *   - Country codes are uppercased (standard ISO 3166-1)
 *   - Store is lowercase ("app_store" | "play_store")
 *   - User IDs are passed as-is (CUID2, already opaque)
 *
 * TTLs are defined in @kairiq-monorepo/types app.constants.ts
 */
import type { Store } from "@kairiq-monorepo/types";
import {
	CACHE_TTL_APP_METADATA_HOURS,
	CACHE_TTL_KEYWORD_METRICS_HOURS,
	CACHE_TTL_KEYWORD_SEARCH_HOURS,
	CACHE_TTL_USER_DATA_MINUTES,
} from "@kairiq-monorepo/types";

// ─── TTLs (in seconds) ────────────────────────────────────────────────────────

export const CacheTTL = {
	/** App metadata (icon, name, developer, rating) — 24h */
	APP_METADATA: CACHE_TTL_APP_METADATA_HOURS * 3600,
	/** Keyword search results (app rankings for a keyword+country) — 5h */
	KEYWORD_SEARCH: CACHE_TTL_KEYWORD_SEARCH_HOURS * 3600,
	/** Keyword metrics (popularity/difficulty/opportunity scores) — 1h */
	KEYWORD_METRICS: CACHE_TTL_KEYWORD_METRICS_HOURS * 3600,
	/** User-specific data (tracked apps, tracked keywords) — 15m */
	USER_DATA: CACHE_TTL_USER_DATA_MINUTES * 60,
	/** App Store search results (app search API) — 5h */
	SEARCH_RESULTS: 5 * 3600,
	/** SWR stale threshold for keyword metrics — refresh if older than 30m */
	KEYWORD_METRICS_STALE_AFTER: 30 * 60,
	/** SWR stale threshold for keyword search — refresh if older than 1h */
	KEYWORD_SEARCH_STALE_AFTER: 1 * 3600,
	/** Single page data (app detail, keyword detail, tracking stats) — 5h */
	SINGLE_PAGE: 5 * 3600,
	/** Autocomplete suggestions — 5h */
	AUTOCOMPLETE: 5 * 3600,
	/** Job run logs — 5h */
	JOB_LOGS: 5 * 3600,
} as const;

// ─── Key Namespaces ───────────────────────────────────────────────────────────

export const CacheKeys = {
	// ── Keyword Search Results ──────────────────────────────────────────────
	// Full app rankings for a keyword in a country+store (up to 200 apps)
	// Cached for 5h — safe to serve stale to users while background-refreshing

	/** `kw:search:<store>:<country>:<keyword>` */
	keywordSearch: (keyword: string, country: string, store: Store): string =>
		`kw:search:${store}:${country.toUpperCase()}:${keyword.toLowerCase().trim()}`,

	/** Prefix for ALL keyword search results — for bulk invalidation */
	keywordSearchPrefix: (): string => "kw:search:",

	/** Prefix for a specific keyword across all countries — for keyword-level invalidation */
	keywordSearchByKeyword: (_keyword: string, store: Store): string =>
		`kw:search:${store}:`,

	// ── Keyword Metrics ─────────────────────────────────────────────────────
	// Popularity / difficulty / opportunity scores for a keyword+country+store
	// Cached for 1h — re-scored after each scrape

	/** `kw:metrics:<store>:<country>:<keyword>` */
	keywordMetrics: (keyword: string, country: string, store: Store): string =>
		`kw:metrics:${store}:${country.toUpperCase()}:${keyword.toLowerCase().trim()}`,

	/** Prefix for all keyword metrics */
	keywordMetricsPrefix: (): string => "kw:metrics:",

	// ── Keyword Explorer (paginated list) ───────────────────────────────────
	// The paginated global keyword list used by the explorer UI
	// Includes search, country filter, favorites filter, app filter
	// Cached for 5h — same TTL as keyword search

	/** `kw:explorer:<userId>:<country>:<search>:<page>` */
	keywordExplorer: (
		userId: string,
		country: string,
		search: string,
		page: number,
	): string =>
		`kw:explorer:${userId}:${country.toUpperCase()}:${search.toLowerCase().trim()}:${page}`,

	/** Prefix for a user's keyword explorer cache — bust on favorite/unfavorite */
	keywordExplorerByUser: (userId: string): string => `kw:explorer:${userId}:`,

	// ── Keyword Detail ──────────────────────────────────────────────────────
	// Full detail for a single keyword (all countries + metrics + top apps)
	// Used by the keyword detail page /keywords/[keyword]

	/** `kw:detail:<store>:<keyword>` */
	keywordDetail: (keyword: string, store: Store): string =>
		`kw:detail:${store}:${keyword.toLowerCase().trim()}`,

	// ── App Rankings for a Keyword ───────────────────────────────────────────
	// Paginated app list for keyword+country on detail page

	/** `kw:apps:<store>:<country>:<keyword>:<page>` */
	keywordApps: (
		keyword: string,
		country: string,
		store: Store,
		page: number,
	): string =>
		`kw:apps:${store}:${country.toUpperCase()}:${keyword.toLowerCase().trim()}:${page}`,

	// ── App Metadata ─────────────────────────────────────────────────────────
	// iTunes / Play Store metadata for a specific app (icon, name, rating, etc.)
	// Cached for 24h — rarely changes

	/** `app:meta:<store>:<storeAppId>` */
	appMetadata: (storeAppId: string, store: Store): string =>
		`app:meta:${store}:${storeAppId}`,

	/** Prefix for all app metadata */
	appMetadataPrefix: (): string => "app:meta:",

	// ── User Data ─────────────────────────────────────────────────────────────
	// User-specific data: tracked apps, tracked keywords, favorites
	// Cached for 15m — short TTL since users modify this frequently

	/** `user:<userId>:tracked-apps` */
	userTrackedApps: (userId: string): string => `user:${userId}:tracked-apps`,

	/** `user:<userId>:tracked-keywords:<appId>` */
	userTrackedKeywords: (userId: string, appId: string): string =>
		`user:${userId}:tracked-keywords:${appId}`,

	/** `user:<userId>:favorites` */
	userFavorites: (userId: string): string => `user:${userId}:favorites`,

	/** Prefix for ALL data belonging to a user — for full user cache bust */
	userPrefix: (userId: string): string => `user:${userId}:`,

	// ── iTunes Search Results ─────────────────────────────────────────────────
	// App Store search results (e.g., searching for "instagram" returns matching apps)
	// Cached for 6h — used by /search page

	/** `search:results:<country>:<term>` */
	searchResults: (term: string, country: string): string =>
		`search:results:${country.toUpperCase()}:${term.toLowerCase().trim()}`,

	/** Prefix for all search results */
	searchResultsPrefix: (): string => "search:results:",

	// ── Tracking Data ─────────────────────────────────────────────────────────
	// Dashboard stats, recent changes, history

	/** `tracking:dashboard:<userId>` */
	trackingDashboard: (userId: string): string => `tracking:dashboard:${userId}`,

	/** `tracking:history:<userId>:<keywordId>:<limit>` */
	trackingHistory: (userId: string, keywordId: string, limit: number): string =>
		`tracking:history:${userId}:${keywordId}:${limit}`,

	/** `tracking:recent:<userId>:<page>` */
	trackingRecentChanges: (userId: string, page: number): string =>
		`tracking:recent:${userId}:${page}`,

	/** Prefix for all tracking data for a user */
	trackingPrefix: (userId: string): string => `tracking:${userId}:`,

	// ── Ratings Data ───────────────────────────────────────────────────────────
	// App rating snapshots

	/** `ratings:latest:<appId>:<country>` */
	ratingsLatest: (appId: string, country: string): string =>
		`ratings:latest:${appId}:${country.toUpperCase()}`,

	/** `ratings:history:<appId>:<country>:<limit>` */
	ratingsHistory: (appId: string, country: string, limit: number): string =>
		`ratings:history:${appId}:${country.toUpperCase()}:${limit}`,

	/** `ratings:prefix:<appId>` */
	ratingsPrefix: (appId: string): string => `ratings:${appId}:`,

	// ── Chart Data ─────────────────────────────────────────────────────────────
	// Top charts

	/** `charts:top:<country>` */
	chartsTop: (country: string): string => `charts:top:${country.toUpperCase()}`,

	/** `charts:history:<appId>:<type>:<country>:<limit>` */
	chartsHistory: (
		appId: string,
		type: string,
		country: string,
		limit: number,
	): string =>
		`charts:history:${appId}:${type}:${country.toUpperCase()}:${limit}`,

	// ── Apps List ──────────────────────────────────────────────────────────────
	// Tracked apps list

	/** `apps:list:<userId>:<page>:<limit>` */
	appsList: (userId: string, page: number, limit: number): string =>
		`apps:list:${userId}:${page}:${limit}`,

	/** `apps:all:<userId>` */
	appsAll: (userId: string): string => `apps:all:${userId}`,

	/** `apps:detail:<userId>:<appId>` */
	appsDetail: (userId: string, appId: string): string =>
		`apps:detail:${userId}:${appId}`,

	/** `apps:itunes:<appId>:<country>` */
	appsItunesDetail: (appId: string, country: string): string =>
		`apps:itunes:${appId}:${country.toUpperCase()}`,

	// ── Analysis Metrics ────────────────────────────────────────────────────────

	/** `analysis:keyword:<trackedKeywordId>` */
	analysisKeywordMetrics: (trackedKeywordId: string): string =>
		`analysis:keyword:${trackedKeywordId}`,

	/** `analysis:app:<userId>:<trackedAppId>` */
	analysisAppMetrics: (userId: string, trackedAppId: string): string =>
		`analysis:app:${userId}:${trackedAppId}`,

	/** `analysis:suggestions:<userId>:<trackedAppId>:<country>` */
	analysisScoredSuggestions: (
		userId: string,
		trackedAppId: string,
		country: string,
	): string =>
		`analysis:suggestions:${userId}:${trackedAppId}:${country.toUpperCase()}`,

	// ── Competitors ──────────────────────────────────────────────────────────────

	/** `competitors:list:<userId>:<page>:<limit>` */
	competitorsList: (userId: string, page: number, limit: number): string =>
		`competitors:list:${userId}:${page}:${limit}`,

	/** `competitors:keywords:<competitorAppId>` */
	competitorKeywords: (competitorAppId: string): string =>
		`competitors:keywords:${competitorAppId}`,

	/** `competitors:overlap:<userId>:<competitorAppId>` */
	competitorOverlap: (userId: string, competitorAppId: string): string =>
		`competitors:overlap:${userId}:${competitorAppId}`,

	// ── Suggestions ──────────────────────────────────────────────────────────────

	/** `suggestions:app:<trackedAppId>:<country>` */
	suggestionsForApp: (trackedAppId: string, country: string): string =>
		`suggestions:app:${trackedAppId}:${country.toUpperCase()}`,

	/** `autocomplete:<term>:<country>` */
	autocomplete: (term: string, country: string): string =>
		`autocomplete:${country.toUpperCase()}:${term.toLowerCase().trim()}`,

	// ── Jobs ──────────────────────────────────────────────────────────────────────

	/** `jobs:runs:<limit>:<functionId?>` */
	jobsLastRuns: (limit: number, functionId?: string): string =>
		`jobs:runs:${limit}${functionId ? `:${functionId}` : ""}`,
} as const;
