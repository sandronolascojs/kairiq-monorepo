/**
 * App Constants
 *
 * Central configuration for the ASO platform.
 * Runtime-tunable values live in system_config DB table.
 * This file contains DEFAULTS (used when DB has no override) and
 * FIXED values (rate limits, API limits) that don't change at runtime.
 *
 * COST MODEL (Workers Paid):
 *   iTunes API: ~20 req/min. At 4s/req = 15 req/min (safe).
 *   Daily budget at 15 req/min: 15 × 60 × 24 = 21,600 API calls/day.
 *   But we only run queue batches, not 24h. A 3h window = 2,700 calls.
 *   Cron queues only what fits; the rest waits for next cycle.
 */

// ─── System Config Keys + Defaults ────────────────────────────────────────────
// These keys map to the system_config table. The default values are used
// when the key doesn't exist in the DB yet (first boot).

export const CONFIG_KEYS = {
	/** How many days to complete a full rotation of all active keywords */
	KEYWORD_ROTATION_DAYS: "keyword_rotation_days",
	/** Minimum refresh_priority score for a keyword to be queued by cron */
	MIN_PRIORITY_FOR_REFRESH: "min_priority_for_refresh",
	/** Max API calls the daily cron should queue (safety cap) */
	DAILY_API_BUDGET: "daily_api_budget",
} as const;

export const CONFIG_DEFAULTS: Record<string, string> = {
	[CONFIG_KEYS.KEYWORD_ROTATION_DAYS]: "7",
	[CONFIG_KEYS.MIN_PRIORITY_FOR_REFRESH]: "5",
	[CONFIG_KEYS.DAILY_API_BUDGET]: "2500",
};

// ─── System Config Seed ───────────────────────────────────────────────────────
// Used by DB seed/migration to populate system_config on first run.

export const SYSTEM_CONFIG_SEED = [
	{
		key: CONFIG_KEYS.KEYWORD_ROTATION_DAYS,
		value: "7",
		description:
			"Days to complete a full keyword rotation. Increase to 10-15 as keyword count grows.",
	},
	{
		key: CONFIG_KEYS.MIN_PRIORITY_FOR_REFRESH,
		value: "5",
		description:
			"Minimum refresh_priority score for cron to queue a keyword. 0 = refresh everything, higher = more selective.",
	},
	{
		key: CONFIG_KEYS.DAILY_API_BUDGET,
		value: "2500",
		description:
			"Max iTunes API calls per daily cron cycle. Safety cap to prevent runaway costs.",
	},
];

// ─── Priority Score Weights ───────────────────────────────────────────────────
// Used by the priority scoring algorithm. Fixed — not in DB because changing
// weights without understanding the formula is dangerous.

export const PRIORITY_WEIGHTS = {
	ENGAGEMENT: 0.45,
	STALENESS: 0.30,
	DATA_QUALITY: 0.15,
	COUNTRY_DEMAND: 0.10,
} as const;

// ─── Keyword Scraping (fixed) ─────────────────────────────────────────────────

/** How stale on-demand data can be before triggering a live fetch (hours) */
export const KEYWORD_ON_DEMAND_STALENESS_HOURS = 5;

/** Max results per iTunes Search API call (API hard limit is 200) */
export const ITUNES_SEARCH_LIMIT = 200;

// ─── Rate Limiting & Retry (fixed) ────────────────────────────────────────────

/**
 * Delay between sequential API requests in queue consumer (ms).
 * 4000ms = 15 req/min, safe under iTunes ~20 req/min limit.
 */
export const QUEUE_POLITE_DELAY_MS = 4_000;

/** Alias for scraper service compatibility */
export const SCRAPER_POLITE_DELAY_MS = QUEUE_POLITE_DELAY_MS;

/** Jitter on queue delay (ms) */
export const QUEUE_POLITE_JITTER_MS = 1_000;

/** Alias for scraper service compatibility */
export const SCRAPER_POLITE_JITTER_MS = QUEUE_POLITE_JITTER_MS;

/** Initial backoff on rate limit (ms) — 30 seconds */
export const SCRAPER_RETRY_BASE_DELAY_MS = 30_000;

/** Maximum backoff cap (ms) — 5 minutes */
export const SCRAPER_RETRY_MAX_DELAY_MS = 300_000;

/** Max retries in ITunesSearchAPI before returning "rate_limited" for re-queue */
export const SCRAPER_MAX_RETRIES_BEFORE_REQUEUE = 5;

/** Max retries for on-demand (user-facing) — must be fast */
export const ON_DEMAND_MAX_RETRIES = 2;

// ─── Cache TTLs ───────────────────────────────────────────────────────────────

export const CACHE_TTL_APP_METADATA_HOURS = 24;
export const CACHE_TTL_KEYWORD_SEARCH_HOURS = 5;
export const CACHE_TTL_KEYWORD_METRICS_HOURS = 1;
export const CACHE_TTL_USER_DATA_MINUTES = 15;

// ─── App Metadata Refresh ─────────────────────────────────────────────────────

export const APP_METADATA_REFRESH_INTERVAL_DAYS = 7;
export const COMPETITOR_METADATA_REFRESH_INTERVAL_DAYS = 7;

// ─── Countries ────────────────────────────────────────────────────────────────

export const DEFAULT_COUNTRY = "US";

export const ALL_COUNTRIES = [
	"US", "CN", "JP", "GB", "KR", "DE", "FR", "BR", "IN", "CA",
	"AU", "RU", "IT", "ES", "MX", "NL", "TR", "SA", "SE", "CH",
	"AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "GR",
	"HU", "IE", "LV", "LT", "LU", "MT", "NO", "PL", "PT", "RO",
	"SK", "SI", "IS", "AL", "AD", "AM", "AZ", "BA", "BY", "GE",
	"LI", "MD", "MC", "ME", "MK", "RS", "SM", "UA", "VA",
	"AF", "BD", "BN", "BT", "KH", "TW", "HK", "ID", "KZ", "KG",
	"LA", "MO", "MY", "MV", "MN", "MM", "NP", "PK", "PH", "SG",
	"LK", "TJ", "TH", "TL", "TM", "UZ", "VN", "FJ", "KI", "MH",
	"FM", "NR", "NZ", "PW", "PG", "WS", "SB", "TO", "TV", "VU",
	"AE", "BH", "IQ", "IR", "IL", "JO", "KW", "LB", "OM", "PS",
	"QA", "SY", "YE",
	"DZ", "AO", "BJ", "BW", "BF", "BI", "CV", "CM", "CF", "TD",
	"KM", "CG", "CD", "CI", "DJ", "EG", "GQ", "ER", "SZ", "ET",
	"GA", "GM", "GH", "GN", "GW", "KE", "LS", "LR", "LY", "MG",
	"MW", "ML", "MR", "MU", "MA", "MZ", "NA", "NE", "NG", "RW",
	"ST", "SN", "SC", "SL", "SO", "ZA", "SS", "SD", "TZ", "TG",
	"TN", "UG", "ZM", "ZW",
	"AG", "AR", "BS", "BB", "BZ", "BO", "CL", "CO", "CR", "CU",
	"DM", "DO", "EC", "SV", "GD", "GT", "GY", "HT", "HN", "JM",
	"KN", "LC", "VC", "NI", "PA", "PY", "PE", "SR", "TT", "UY",
	"VE",
] as const;

export type CountryCode = (typeof ALL_COUNTRIES)[number];

// ─── Cron Schedule ────────────────────────────────────────────────────────────

/** Daily at 2 AM UTC — runs priority scoring + queues daily batch */
export const CRON_KEYWORD_REFRESH = "0 2 * * *";

// ─── Queue Configuration (cost-optimized) ─────────────────────────────────────

/** Single consumer — avoid parallel rate limit collisions */
export const QUEUE_MAX_CONCURRENCY = 1;

/** 5 messages per batch × 4s each = 20s per invocation (within 30s CPU limit) */
export const QUEUE_BATCH_SIZE = 5;

/** Wait up to 30s for batch to fill — fewer invocations when idle */
export const QUEUE_MAX_WAIT_MS = 30_000;

/** Retry failed messages after 5 minutes */
export const QUEUE_RETRY_DELAY_SECONDS = 300;

/** Max retries before DLQ (10 retries × 5 min = 50 min of retrying) */
export const QUEUE_MAX_RETRIES = 10;

/** Main queue retention — 7 days */
export const QUEUE_RETENTION_SECONDS = 60 * 60 * 24 * 7;

/** DLQ retention — 14 days */
export const QUEUE_DLQ_RETENTION_SECONDS = 60 * 60 * 24 * 14;

// ─── Pagination ───────────────────────────────────────────────────────────────

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 200;
