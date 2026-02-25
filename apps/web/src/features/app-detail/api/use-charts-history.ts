"use client";

import {
	CHART_TYPE_SLUG,
	DEFAULT_COUNTRY,
	type ChartTypeSlug,
	type CountryCode,
} from "@kairiq-monorepo/api";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseChartsHistoryInput {
	appId: string;
	chartType?: ChartTypeSlug;
	country?: CountryCode;
	limit?: number;
}

export function useChartsHistory(
	input: UseChartsHistoryInput,
	options?: { staleTime?: number },
) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.charts.getHistory.queryOptions({
			appId: input.appId,
			chartType: input.chartType ?? CHART_TYPE_SLUG.TOP_FREE,
			country: input.country ?? DEFAULT_COUNTRY,
			limit: input.limit ?? 30,
		}),
		staleTime: options?.staleTime,
	});
}
