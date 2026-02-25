"use client";

import { DEFAULT_COUNTRY, type CountryCode } from "@kairiq-monorepo/api";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseRatingsHistoryInput {
	appId: string;
	country?: CountryCode;
	limit?: number;
}

export function useRatingsHistory(
	input: UseRatingsHistoryInput,
	options?: { staleTime?: number },
) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.ratings.getHistory.queryOptions({
			appId: input.appId,
			country: input.country ?? DEFAULT_COUNTRY,
			limit: input.limit ?? 30,
		}),
		staleTime: options?.staleTime,
	});
}
