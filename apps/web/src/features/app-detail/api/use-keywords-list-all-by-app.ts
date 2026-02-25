"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseKeywordsListAllByAppInput {
	trackedAppId: string;
}

export function useKeywordsListAllByApp(input: UseKeywordsListAllByAppInput) {
	const trpc = useTRPC();
	return useQuery(
		trpc.keywords.listAllByApp.queryOptions({
			trackedAppId: input.trackedAppId,
		}),
	);
}
