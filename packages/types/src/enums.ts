// ─── Store ────────────────────────────────────────────────────────────────────
// App store platforms. Extensible for future stores (e.g., HUAWEI, AMAZON).

export const STORE = {
	APP_STORE: "APP_STORE",
	PLAY_STORE: "PLAY_STORE",
} as const;

export type Store = (typeof STORE)[keyof typeof STORE];

// ─── Rank Change Type ─────────────────────────────────────────────────────────
// Direction of rank movement between snapshots.

export const RANK_CHANGE = {
	IMPROVED: "IMPROVED",
	DROPPED: "DROPPED",
	STABLE: "STABLE",
	NEW: "NEW",
	LOST: "LOST",
} as const;

export type RankChange = (typeof RANK_CHANGE)[keyof typeof RANK_CHANGE];

// ─── Job Status ───────────────────────────────────────────────────────────────
// Status of background job runs (cron, queues, etc.).

export const JOB_STATUS = {
	PENDING: "PENDING",
	RUNNING: "RUNNING",
	COMPLETED: "COMPLETED",
	FAILED: "FAILED",
} as const;

export type JobStatus = (typeof JOB_STATUS)[keyof typeof JOB_STATUS];

// ─── Trend Direction ──────────────────────────────────────────────────────────
// Keyword metric trend compared to prior snapshot.

export const TREND_DIRECTION = {
	UP: "up",
	DOWN: "down",
	STABLE: "stable",
	NEW: "new",
} as const;

export type TrendDirection =
	(typeof TREND_DIRECTION)[keyof typeof TREND_DIRECTION];

// ─── Keyword Suggestion Source ────────────────────────────────────────────────
// How a keyword suggestion was discovered.

export const SUGGESTION_SOURCE = {
	COMPETITOR_TITLE: "competitor_title",
	AUTOCOMPLETE: "autocomplete",
	ANALYSIS: "analysis",
	MANUAL: "manual",
} as const;

export type SuggestionSource =
	(typeof SUGGESTION_SOURCE)[keyof typeof SUGGESTION_SOURCE];

// ─── Chart Type ───────────────────────────────────────────────────────────────
// Store chart categories (snake_case for DB/backend).

export const CHART_TYPE = {
	TOP_FREE: "top_free",
	TOP_PAID: "top_paid",
	TOP_GROSSING: "top_grossing",
} as const;

export type ChartType = (typeof CHART_TYPE)[keyof typeof CHART_TYPE];

/**
 * Chart type as used in API inputs and URLs (kebab-case).
 * Map to CHART_TYPE when calling backend/DB.
 */
export const CHART_TYPE_SLUG = {
	TOP_FREE: "top-free",
	TOP_PAID: "top-paid",
} as const;

export type ChartTypeSlug = (typeof CHART_TYPE_SLUG)[keyof typeof CHART_TYPE_SLUG];

// ─── Scrape Source ────────────────────────────────────────────────────────────
// How data was obtained.

export const SCRAPE_SOURCE = {
	ITUNES_SEARCH: "itunes_search",
	ITUNES_LOOKUP: "itunes_lookup",
	PLAY_STORE_API: "play_store_api",
} as const;

export type ScrapeSource = (typeof SCRAPE_SOURCE)[keyof typeof SCRAPE_SOURCE];
