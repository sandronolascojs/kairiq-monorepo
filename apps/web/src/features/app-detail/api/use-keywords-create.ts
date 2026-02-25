"use client";

import type { Store } from "@kairiq-monorepo/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseKeywordsCreateInput {
	trackedAppId: string;
	keyword: string;
	country?: string;
	store?: Store;
}

export function useKeywordsCreate() {
	const trpc = useTRPC();
	const queryClient = useQueryClient();
	return useMutation({
		...trpc.keywords.create.mutationOptions(),
		onSuccess: (_data, variables) => {
			void queryClient.invalidateQueries({
				queryKey: trpc.keywords.listByApp.queryOptions({
					trackedAppId: variables.trackedAppId,
					page: 1,
				}).queryKey,
			});
			void queryClient.invalidateQueries({
				queryKey: trpc.keywords.listAllByApp.queryOptions({
					trackedAppId: variables.trackedAppId,
				}).queryKey,
			});
		},
	});
}
