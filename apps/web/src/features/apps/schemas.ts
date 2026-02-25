import { CHART_TYPE_SLUG } from "@kairiq-monorepo/api";
import { z } from "zod";

/** Search form: single query field for App Store search. */
export const searchFormSchema = z.object({
	q: z
		.string()
		.min(1, "Enter a search term.")
		.max(200, "Search term must be at most 200 characters.")
		.transform((s) => s.trim()),
});

export type SearchFormValues = z.infer<typeof searchFormSchema>;

const CHART_TYPE_SLUG_VALUES = [
	CHART_TYPE_SLUG.TOP_FREE,
	CHART_TYPE_SLUG.TOP_PAID,
] as const;

/** Chart filters: type, sort, min rating, min reviews. */
export const chartFiltersSchema = z.object({
	chartType: z.enum(CHART_TYPE_SLUG_VALUES),
	sortBy: z.enum(["position", "rating", "reviews"]),
	minRating: z.enum(["any", "3", "4", "4.5"]),
	minReviews: z.enum(["any", "100", "1000", "10000"]),
});

export type ChartFiltersFormValues = z.infer<typeof chartFiltersSchema>;

export const DEFAULT_CHART_FILTERS: ChartFiltersFormValues = {
	chartType: CHART_TYPE_SLUG.TOP_FREE,
	sortBy: "position",
	minRating: "any",
	minReviews: "any",
};

const CHART_TYPES: ChartFiltersFormValues["chartType"][] = [
	CHART_TYPE_SLUG.TOP_FREE,
	CHART_TYPE_SLUG.TOP_PAID,
];
const SORT_BYS: ChartFiltersFormValues["sortBy"][] = [
	"position",
	"rating",
	"reviews",
];
const MIN_RATINGS: ChartFiltersFormValues["minRating"][] = [
	"any",
	"3",
	"4",
	"4.5",
];
const MIN_REVIEWS: ChartFiltersFormValues["minReviews"][] = [
	"any",
	"100",
	"1000",
	"10000",
];

/** Coerce URL/parser string values to valid ChartFiltersFormValues (SSR-safe). */
export function chartFiltersFromParams(params: {
	chartType?: string | null;
	sortBy?: string | null;
	minRating?: string | null;
	minReviews?: string | null;
}): ChartFiltersFormValues {
	return {
		chartType: CHART_TYPES.includes(
			params.chartType as ChartFiltersFormValues["chartType"],
		)
			? (params.chartType as ChartFiltersFormValues["chartType"])
			: DEFAULT_CHART_FILTERS.chartType,
		sortBy: SORT_BYS.includes(params.sortBy as ChartFiltersFormValues["sortBy"])
			? (params.sortBy as ChartFiltersFormValues["sortBy"])
			: DEFAULT_CHART_FILTERS.sortBy,
		minRating: MIN_RATINGS.includes(
			params.minRating as ChartFiltersFormValues["minRating"],
		)
			? (params.minRating as ChartFiltersFormValues["minRating"])
			: DEFAULT_CHART_FILTERS.minRating,
		minReviews: MIN_REVIEWS.includes(
			params.minReviews as ChartFiltersFormValues["minReviews"],
		)
			? (params.minReviews as ChartFiltersFormValues["minReviews"])
			: DEFAULT_CHART_FILTERS.minReviews,
	};
}
