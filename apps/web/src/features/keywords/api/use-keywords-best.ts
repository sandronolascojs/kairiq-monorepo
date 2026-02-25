"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseKeywordsBestInput {
	limit?: number;
}

export function useKeywordsBest(
	input?: UseKeywordsBestInput,
	options?: { staleTime?: number },
) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.keywords.getBestKeywords.queryOptions({
			limit: input?.limit ?? 50,
		}),
		staleTime: options?.staleTime,
	});
}
