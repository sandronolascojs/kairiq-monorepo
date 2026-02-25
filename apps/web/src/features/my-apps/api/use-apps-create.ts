"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseAppsCreateInput {
	appId: string;
	country?: string;
}

export function useAppsCreate() {
	const trpc = useTRPC();
	const queryClient = useQueryClient();
	return useMutation({
		...trpc.apps.create.mutationOptions(),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: trpc.apps.list.queryOptions().queryKey });
			void queryClient.invalidateQueries({ queryKey: trpc.apps.listAll.queryOptions().queryKey });
		},
	});
}
