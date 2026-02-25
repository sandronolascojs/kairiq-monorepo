"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseTrackingRunForAppInput {
	trackedAppId: string;
}

export function useTrackingRunForApp() {
	const trpc = useTRPC();
	const queryClient = useQueryClient();
	return useMutation({
		...trpc.tracking.runForApp.mutationOptions(),
		onSuccess: () => {
			void queryClient.invalidateQueries({
				queryKey: trpc.tracking.getDashboardStats.queryOptions().queryKey,
			});
			void queryClient.invalidateQueries({
				queryKey: trpc.tracking.getRecentChanges.queryOptions().queryKey,
			});
		},
	});
}
