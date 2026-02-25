"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseRecentChangesInput {
	page?: number;
	limit?: number;
}

export function useRecentChanges(input?: UseRecentChangesInput) {
	const trpc = useTRPC();
	return useQuery(
		trpc.tracking.getRecentChanges.queryOptions({
			page: input?.page ?? 1,
			limit: input?.limit ?? 10,
		}),
	);
}
