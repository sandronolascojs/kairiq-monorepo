"use client";

import { DEFAULT_COUNTRY, STORE, type CountryCode, type Store } from "@kairiq-monorepo/api";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseKeywordsListAllInput {
	search?: string;
	onlyFavorites?: boolean;
	country?: CountryCode;
	store?: Store;
	trackedAppId?: string;
	limit?: number;
	offset?: number;
}

export function useKeywordsListAll(
	input?: UseKeywordsListAllInput,
	options?: { staleTime?: number },
) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.keywords.listAllKeywords.queryOptions({
			search: input?.search ?? "",
			onlyFavorites: input?.onlyFavorites ?? false,
			country: input?.country ?? DEFAULT_COUNTRY,
			store: input?.store ?? STORE.APP_STORE,
			trackedAppId: input?.trackedAppId,
			limit: input?.limit ?? 50,
			offset: input?.offset ?? 0,
		}),
		staleTime: options?.staleTime,
	});
}
