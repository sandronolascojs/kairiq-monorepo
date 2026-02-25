// ─── iTunes API ───────────────────────────────────────────────────────────────
export { ITunesSearchAPI } from "./itunes-api";
export type {
	ITunesApp,
	ITunesSearchResponse,
	ITunesSearchResult,
	ITunesSearchStatus,
} from "./itunes-api";

// ─── Keyword Algorithm v6 ─────────────────────────────────────────────────────
export {
	computeKeywordMetrics,
	computePopularity,
	computeDifficulty,
	computeOpportunity,
	getOpportunityInsights,
	collectSignals,
	fetchAutocomplete,
} from "./keyword-algorithm";
export type {
	KeywordMetrics,
	KeywordSignals,
	Top10App,
	OpportunityInsights,
	PriorMetrics,
	SearchResultApp,
} from "./keyword-algorithm";

// ─── Priority Scoring ─────────────────────────────────────────────────────────
export {
	computeRefreshPriority,
	computeEngagementScore,
	computeStalenessScore,
	computeDataQualityScore,
	computeCountryDemandScore,
	decaySearchCount,
} from "./priority-scoring";
export type { PriorityInput, PriorityBreakdown } from "./priority-scoring";

// ─── Utils ────────────────────────────────────────────────────────────────────
export { sleep, jitter, randInt } from "./utils";
