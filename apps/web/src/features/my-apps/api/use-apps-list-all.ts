"use client";

import type { AppRouter, inferRouterOutputs } from "@kairiq-monorepo/api";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

type RouterOutputs = inferRouterOutputs<AppRouter>;
export type AppsListAllData = RouterOutputs["apps"]["listAll"];

export function useAppsListAll(options?: { staleTime?: number }) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.apps.listAll.queryOptions(),
		staleTime: options?.staleTime,
	});
}
