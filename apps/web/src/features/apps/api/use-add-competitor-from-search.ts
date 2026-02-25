"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseAddCompetitorFromSearchInput {
	appId: string;
	appName: string;
	appStoreUrl: string;
	iconUrl: string;
	developerName: string;
	category?: string;
	country?: string;
}

export function useAddCompetitorFromSearch() {
	const trpc = useTRPC();
	const queryClient = useQueryClient();
	return useMutation({
		...trpc.competitors.createFromSearchResult.mutationOptions(),
		onSuccess: () => {
			void queryClient.invalidateQueries({
				queryKey: trpc.competitors.pathKey(),
			});
		},
	});
}
