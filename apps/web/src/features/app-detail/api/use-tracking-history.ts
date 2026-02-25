"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseTrackingHistoryInput {
	trackedKeywordId: string;
	limit?: number;
}

export function useTrackingHistory(input: UseTrackingHistoryInput) {
	const trpc = useTRPC();
	return useQuery(
		trpc.tracking.getHistory.queryOptions({
			trackedKeywordId: input.trackedKeywordId,
			limit: input.limit ?? 30,
		}),
	);
}
