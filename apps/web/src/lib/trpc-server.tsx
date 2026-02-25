import "server-only";

import type { AppRouter } from "@kairiq-monorepo/api";
import { env } from "@kairiq-monorepo/env/web";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import type { TRPCQueryOptions } from "@trpc/tanstack-react-query";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { headers } from "next/headers";
import { cache } from "react";
import { makeQueryClient } from "./query-client";

export const getQueryClient = cache(makeQueryClient);

export const getTRPC = cache(() =>
	createTRPCOptionsProxy<AppRouter>({
		client: createTRPCClient<AppRouter>({
			links: [
				httpBatchLink({
					url: `${env.NEXT_PUBLIC_SERVER_URL}/trpc`,
					async headers() {
						const headersList = await headers();
						const headersObj: Record<string, string> = {};
						headersList.forEach((value, key) => {
							headersObj[key] = value;
						});
						return headersObj;
					},
					fetch(url, options) {
						return fetch(url, {
							...options,
							credentials: "include",
						});
					},
				}),
			],
		}),
		queryClient: getQueryClient,
	}),
);

export const trpc = new Proxy({} as ReturnType<typeof getTRPC>, {
	get(_t, prop) {
		return getTRPC()[prop as keyof ReturnType<typeof getTRPC>];
	},
});

export function HydrateClient(props: { children: React.ReactNode }) {
	const queryClient = getQueryClient();
	return (
		<HydrationBoundary state={dehydrate(queryClient)}>
			{props.children}
		</HydrationBoundary>
	);
}

export function prefetch<T extends ReturnType<TRPCQueryOptions<any>>>(
	queryOptions: T,
) {
	const queryClient = getQueryClient();
	if (queryOptions.queryKey[1]?.type === "infinite") {
		return queryClient.prefetchInfiniteQuery(queryOptions as any);
	}
	return queryClient.prefetchQuery(queryOptions);
}
