"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseSuggestionsCompetitorKeywordsInput {
	competitorAppId: string;
}

export function useSuggestionsCompetitorKeywords(
	input: UseSuggestionsCompetitorKeywordsInput,
	options?: { enabled?: boolean; staleTime?: number },
) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.suggestions.getCompetitorKeywords.queryOptions({
			competitorAppId: input.competitorAppId,
		}),
		enabled: options?.enabled ?? true,
		staleTime: options?.staleTime,
	});
}
