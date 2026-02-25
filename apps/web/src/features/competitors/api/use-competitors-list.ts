"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseCompetitorsListInput {
	page?: number;
	limit?: number;
}

export function useCompetitorsList(
	input?: UseCompetitorsListInput,
	options?: { staleTime?: number },
) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.competitors.list.queryOptions({
			page: input?.page ?? 1,
			limit: input?.limit ?? 10,
		}),
		staleTime: options?.staleTime,
	});
}
