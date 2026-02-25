"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseAppsListInput {
	page?: number;
	limit?: number;
}

export function useAppsList(
	input?: UseAppsListInput,
	options?: { staleTime?: number },
) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.apps.list.queryOptions({
			page: input?.page ?? 1,
			limit: input?.limit ?? 12,
		}),
		staleTime: options?.staleTime,
	});
}
