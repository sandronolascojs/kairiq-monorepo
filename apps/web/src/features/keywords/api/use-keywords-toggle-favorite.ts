"use client";

import type { Store } from "@kairiq-monorepo/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseKeywordsToggleFavoriteInput {
	keyword: string;
	country?: string;
	store?: Store;
}

export function useKeywordsToggleFavorite() {
	const trpc = useTRPC();
	const queryClient = useQueryClient();
	return useMutation({
		...trpc.keywords.toggleFavorite.mutationOptions(),
		onSuccess: () => {
			void queryClient.invalidateQueries({
				queryKey: trpc.keywords.pathKey(),
			});
		},
	});
}
