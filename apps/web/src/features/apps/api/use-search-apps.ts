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
export type SearchAppsData = RouterOutputs["aso"]["searchApps"];

export interface UseSearchAppsInput {
	term: string;
	country?: CountryCode;
	limit?: number;
}

export function useSearchApps(
	input: UseSearchAppsInput,
	options?: { enabled?: boolean; staleTime?: number },
) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.aso.searchApps.queryOptions({
			term: input.term,
			country: input.country ?? DEFAULT_COUNTRY,
			limit: input.limit ?? 200,
		}),
		enabled: options?.enabled ?? input.term.length > 0,
		staleTime: options?.staleTime,
	});
}
