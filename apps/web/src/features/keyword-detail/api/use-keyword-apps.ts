"use client";

import { STORE, type Store } from "@kairiq-monorepo/api";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseKeywordAppsInput {
	keyword: string;
	country: string;
	store?: Store;
	page?: number;
	pageSize?: number;
}

export function useKeywordApps(
	input: UseKeywordAppsInput,
	options?: { enabled?: boolean; staleTime?: number },
) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.keywords.getKeywordApps.queryOptions({
			keyword: input.keyword,
			country: input.country,
			store: input.store ?? STORE.APP_STORE,
			page: input.page ?? 1,
			pageSize: input.pageSize ?? 50,
		}),
		enabled: options?.enabled ?? true,
		staleTime: options?.staleTime,
	});
}
