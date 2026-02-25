"use client";

import { DEFAULT_COUNTRY, type CountryCode } from "@kairiq-monorepo/api";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc-client";

export interface UseAppsGetItunesDetailInput {
	appId: string;
	country?: CountryCode;
}

export function useAppsGetItunesDetail(
	input: UseAppsGetItunesDetailInput,
	options?: { staleTime?: number },
) {
	const trpc = useTRPC();
	return useQuery({
		...trpc.apps.getItunesDetail.queryOptions({
			appId: input.appId,
			country: input.country ?? DEFAULT_COUNTRY,
		}),
		staleTime: options?.staleTime,
	});
}
