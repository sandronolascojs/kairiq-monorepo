import { DEFAULT_COUNTRY, CHART_TYPE_SLUG } from "@kairiq-monorepo/api";
import { createLoader, parseAsInteger, parseAsString } from "nuqs/server";

export const PAGE_SIZE = 10;

// ─── Shared page parser ──────────────────────────────────
// scroll:false   — no jarring scroll-to-top on pagination (history-scroll-behavior)
// clearOnDefault — omit ?page=1 from URL to keep URLs clean (perf-clear-on-default)
const pageParser = parseAsInteger
	.withDefault(1)
	.withOptions({ scroll: false, clearOnDefault: true });

// ─── Global: country selector ────────────────────────────
export const globalSearchParams = {
	country: parseAsString.withDefault(DEFAULT_COUNTRY),
};
export const loadGlobalParams = createLoader(globalSearchParams);

// ─── Search page ─────────────────────────────────────────
// All query params are SSR via loadSearchPageParams; client useQueryStates uses same parsers.
const searchChartTypeParser = parseAsString
	.withDefault(CHART_TYPE_SLUG.TOP_FREE)
	.withOptions({ clearOnDefault: true });
const searchSortByParser = parseAsString
	.withDefault("position")
	.withOptions({ clearOnDefault: true });
const searchMinRatingParser = parseAsString
	.withDefault("any")
	.withOptions({ clearOnDefault: true });
const searchMinReviewsParser = parseAsString
	.withDefault("any")
	.withOptions({ clearOnDefault: true });

export const searchPageParams = {
	q: parseAsString.withDefault(""),
	country: parseAsString.withDefault(DEFAULT_COUNTRY),
	limit: parseAsInteger.withDefault(50),
	resultsPage: pageParser, // search results panel pagination
	chartsPage: pageParser, // top-charts panel pagination
	chartType: searchChartTypeParser,
	sortBy: searchSortByParser,
	minRating: searchMinRatingParser,
	minReviews: searchMinReviewsParser,
};
export const loadSearchPageParams = createLoader(searchPageParams);

// ─── Apps page ───────────────────────────────────────────
export const appsPageParams = {
	dialog: parseAsString,
	page: pageParser,
};
export const loadAppsPageParams = createLoader(appsPageParams);

// ─── App detail page ─────────────────────────────────────
export const appDetailPageParams = {
	tab: parseAsString.withDefault("keywords"),
	page: pageParser,
};
export const loadAppDetailPageParams = createLoader(appDetailPageParams);

// ─── Keywords page ───────────────────────────────────────
export const keywordsPageParams = {
	appId: parseAsString,
	country: parseAsString.withDefault(""), // empty = all countries
	page: pageParser, // Favorites tab pagination
	explorerPage: pageParser, // Explorer tab pagination
};
export const loadKeywordsPageParams = createLoader(keywordsPageParams);

// ─── Keyword detail page ─────────────────────────────────
export const keywordDetailPageParams = {
	country: parseAsString.withDefault(DEFAULT_COUNTRY),
	appsPage: pageParser,
};
export const loadKeywordDetailPageParams = createLoader(
	keywordDetailPageParams,
);

// ─── Competitors page ────────────────────────────────────
export const competitorsPageParams = {
	country: parseAsString.withDefault(DEFAULT_COUNTRY),
	page: pageParser,
};
export const loadCompetitorsPageParams = createLoader(competitorsPageParams);

// ─── Dashboard ───────────────────────────────────────────
export const dashboardPageParams = {
	page: pageParser,
};
export const loadDashboardPageParams = createLoader(dashboardPageParams);

// ─── Store app detail ────────────────────────────────────
export const storeDetailPageParams = {
	country: parseAsString.withDefault(DEFAULT_COUNTRY),
};
export const loadStoreDetailPageParams = createLoader(storeDetailPageParams);
