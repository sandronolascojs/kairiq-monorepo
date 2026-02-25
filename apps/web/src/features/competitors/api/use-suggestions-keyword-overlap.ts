"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseSuggestionsKeywordOverlapInput {
	competitorAppId: string;
}

export function useSuggestionsKeywordOverlap(
	input: UseSuggestionsKeywordOverlapInput,
	options?: { enabled?: boolean; staleTime?: number },
) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.suggestions.getKeywordOverlap.queryOptions({
			competitorAppId: input.competitorAppId,
		}),
		enabled: options?.enabled ?? true,
		staleTime: options?.staleTime,
	});
}
