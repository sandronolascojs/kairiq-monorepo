/**
 * Priority Scoring Algorithm
 *
 * Pure scoring logic — no DB dependency. Computes refresh_priority
 * for a keyword+country pair given its raw signals.
 *
 * Score formula (0-100):
 *   refresh_priority =
 *     (engagement × 0.45)       — user demand for this keyword+country
 *   + (staleness × 0.30)        — how overdue for refresh
 *   + (data_quality × 0.15)     — value of keeping metrics fresh
 *   + (country_demand × 0.10)   — how many users operate in this country
 *
 * Score of 0 = nobody cares, never queued.
 * Score of 80+ = hot keyword in active market, refreshed first.
 */
import { PRIORITY_WEIGHTS } from "@kairiq-monorepo/types";

// ─── Input Type ───────────────────────────────────────────────────────────────

export interface PriorityInput {
	/** Times searched in last 30 days (decayed daily) */
	searchCount30d: number;
	/** Number of users who favorited this keyword+country */
	favoriteCount: number;
	/** Number of tracked apps using this keyword+country */
	trackedAppCount: number;
	/** Days since last metrics refresh (null = never refreshed) */
	daysSinceRefresh: number | null;
	/** Keyword popularity score 0-100 (null = no data) */
	popularity: number | null;
	/** Keyword difficulty score 0-100 (null = no data) */
	difficulty: number | null;
	/** Keyword opportunity score 0-100 (null = no data) */
	opportunity: number | null;
	/** Number of distinct users operating in this country */
	usersInCountry: number;
	/** How many days a full rotation should take (from system_config) */
	rotationDays: number;
}

export interface PriorityBreakdown {
	engagement: number;
	staleness: number;
	dataQuality: number;
	countryDemand: number;
	total: number;
}

// ─── Scoring Functions ────────────────────────────────────────────────────────

function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

/**
 * Engagement score (0-100)
 *
 * Based on user activity:
 *   - search_count_30d: log2 scale × 10 (decayed daily, so recent searches weigh more)
 *   - favorite_count × 15 (each favorite = strong intent)
 *   - tracked_app_count × 20 (each tracked app = highest intent)
 *
 * Examples:
 *   Never searched, 0 favorites, 0 tracked → 0
 *   Searched 5 times, 1 favorite → ~33
 *   Searched 20 times, 2 favorites, 3 tracked → 100
 */
export function computeEngagementScore(input: PriorityInput): number {
	const searchScore = Math.log2(Math.max(input.searchCount30d, 0) + 1) * 10;
	const favoriteScore = Math.max(input.favoriteCount, 0) * 15;
	const trackedScore = Math.max(input.trackedAppCount, 0) * 20;
	return clamp(Math.round(searchScore + favoriteScore + trackedScore), 0, 100);
}

/**
 * Staleness score (0-100)
 *
 * Linear scale: 0 at just-refreshed, 100 at rotation_days stale.
 * Keywords never refreshed (null) get score 100.
 *
 * Examples (rotation_days=7):
 *   Just refreshed → 0
 *   3 days stale → ~43
 *   7+ days stale → 100
 *   Never refreshed → 100
 */
export function computeStalenessScore(input: PriorityInput): number {
	if (input.daysSinceRefresh == null) return 100;
	const ratio = input.daysSinceRefresh / Math.max(input.rotationDays, 1);
	return clamp(Math.round(ratio * 100), 0, 100);
}

/**
 * Data quality score (0-100)
 *
 * Average of popularity + difficulty + opportunity.
 * High-value keywords (pop=80, diff=60, opp=70 → 70) are worth keeping fresh.
 * Keywords with no data yet get 50 (benefit of the doubt for first scrape).
 */
export function computeDataQualityScore(input: PriorityInput): number {
	const pop = input.popularity;
	const diff = input.difficulty;
	const opp = input.opportunity;

	if (pop == null && diff == null && opp == null) return 50;

	const sum = (pop ?? 0) + (diff ?? 0) + (opp ?? 0);
	const count = (pop != null ? 1 : 0) + (diff != null ? 1 : 0) + (opp != null ? 1 : 0);
	return count > 0 ? clamp(Math.round(sum / count), 0, 100) : 50;
}

/**
 * Country demand score (0-100)
 *
 * Based on how many active users operate in this country.
 * Countries with 0 users → 0 → keyword never queued for this country.
 *
 * Examples:
 *   0 users → 0 (skip entirely)
 *   1 user → 25
 *   4+ users → 100
 */
export function computeCountryDemandScore(input: PriorityInput): number {
	return clamp(Math.max(input.usersInCountry, 0) * 25, 0, 100);
}

/**
 * Compute the final refresh_priority score (0-100).
 *
 * If country_demand is 0 (no users in country), total is 0 regardless
 * of other scores. This is the key optimization — we never waste API
 * calls on countries nobody uses.
 */
export function computeRefreshPriority(input: PriorityInput): PriorityBreakdown {
	const engagement = computeEngagementScore(input);
	const staleness = computeStalenessScore(input);
	const dataQuality = computeDataQualityScore(input);
	const countryDemand = computeCountryDemandScore(input);

	// Hard gate: if nobody operates in this country, score is 0
	if (countryDemand === 0) {
		return { engagement, staleness, dataQuality, countryDemand, total: 0 };
	}

	const total = clamp(
		Math.round(
			engagement * PRIORITY_WEIGHTS.ENGAGEMENT +
				staleness * PRIORITY_WEIGHTS.STALENESS +
				dataQuality * PRIORITY_WEIGHTS.DATA_QUALITY +
				countryDemand * PRIORITY_WEIGHTS.COUNTRY_DEMAND,
		),
		0,
		100,
	);

	return { engagement, staleness, dataQuality, countryDemand, total };
}

/**
 * Apply daily decay to a search count.
 * ~3% daily decay ≈ 30-day half-life.
 * A keyword searched 100 times decays to ~50 after 30 days of no activity.
 */
export function decaySearchCount(currentCount: number): number {
	return Math.max(0, Math.floor(currentCount * 0.97));
}
