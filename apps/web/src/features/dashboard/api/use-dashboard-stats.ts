"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export function useDashboardStats() {
	const trpc = useTRPC();
	return useQuery(trpc.tracking.getDashboardStats.queryOptions());
}
