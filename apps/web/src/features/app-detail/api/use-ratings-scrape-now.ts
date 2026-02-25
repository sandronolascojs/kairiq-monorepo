"use client";

import { DEFAULT_COUNTRY, type CountryCode } from "@kairiq-monorepo/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseRatingsScrapeNowInput {
	appId: string;
	country?: CountryCode;
}

export function useRatingsScrapeNow() {
	const trpc = useTRPC();
	const queryClient = useQueryClient();
	return useMutation({
		...trpc.ratings.scrapeNow.mutationOptions(),
		onSuccess: (_data, variables) => {
			void queryClient.invalidateQueries({
				queryKey: trpc.ratings.getLatest.queryOptions({
					appId: variables.appId,
					country: variables.country ?? DEFAULT_COUNTRY,
				}).queryKey,
			});
			void queryClient.invalidateQueries({
				queryKey: trpc.ratings.getHistory.queryOptions({
					appId: variables.appId,
					country: variables.country ?? DEFAULT_COUNTRY,
				}).queryKey,
			});
		},
	});
}
