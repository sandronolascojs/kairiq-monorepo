"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseKeywordsListByAppInput {
	trackedAppId: string;
	page?: number;
	limit?: number;
}

export function useKeywordsListByApp(
	input: UseKeywordsListByAppInput,
	options?: { enabled?: boolean; staleTime?: number },
) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.keywords.listByApp.queryOptions({
			trackedAppId: input.trackedAppId,
			page: input.page ?? 1,
			limit: input.limit ?? 50,
		}),
		enabled: options?.enabled ?? true,
		staleTime: options?.staleTime,
	});
}
