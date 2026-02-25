"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseKeywordsDeleteInput {
	id: string;
}

export function useKeywordsDelete() {
	const trpc = useTRPC();
	const queryClient = useQueryClient();
	return useMutation({
		...trpc.keywords.delete.mutationOptions(),
		onSuccess: () => {
			void queryClient.invalidateQueries({
				queryKey: trpc.keywords.pathKey(),
			});
		},
	});
}
