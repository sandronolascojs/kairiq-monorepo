"use client";

import {
	DEFAULT_COUNTRY,
	type AppRouter,
	type CountryCode,
	type inferRouterOutputs,
} from "@kairiq-monorepo/api";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

type RouterOutputs = inferRouterOutputs<AppRouter>;
export type TopChartsData = RouterOutputs["charts"]["getTopCharts"];

export interface UseTopChartsInput {
	country?: CountryCode;
}

export function useTopCharts(
	input?: UseTopChartsInput,
	options?: { staleTime?: number },
) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.charts.getTopCharts.queryOptions({
			country: input?.country ?? DEFAULT_COUNTRY,
		}),
		staleTime: options?.staleTime,
	});
}
