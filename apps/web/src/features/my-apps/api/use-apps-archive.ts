"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseAppsArchiveInput {
	id: string;
}

export function useAppsArchive() {
	const trpc = useTRPC();
	const queryClient = useQueryClient();
	return useMutation({
		...trpc.apps.archive.mutationOptions(),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: trpc.apps.list.queryOptions().queryKey });
			void queryClient.invalidateQueries({ queryKey: trpc.apps.listAll.queryOptions().queryKey });
		},
	});
}
