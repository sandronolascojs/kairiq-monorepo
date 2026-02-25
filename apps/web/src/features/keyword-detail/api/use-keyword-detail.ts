"use client";

import { STORE, type Store } from "@kairiq-monorepo/api";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseKeywordDetailInput {
	keyword: string;
	store?: Store;
}

export function useKeywordDetail(
	input: UseKeywordDetailInput,
	options?: { staleTime?: number },
) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.keywords.getKeywordDetail.queryOptions({
			keyword: input.keyword,
			store: input.store ?? STORE.APP_STORE,
		}),
		staleTime: options?.staleTime,
	});
}
