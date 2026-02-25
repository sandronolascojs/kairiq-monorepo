import {
	defaultShouldDehydrateQuery,
	QueryClient,
} from "@tanstack/react-query";
import superjson from "superjson";

// ─── staleTime constants ──────────────────────────────────────────────────────
// Centralised so individual queryOptions() calls can import and override.
export const STALE = {
	/** Near-realtime data (dashboard stats, recent rank changes). */
	short: 30 * 1000,
	/** Semi-static lists that rarely change (apps, keywords, competitors). */
	medium: 2 * 60 * 1000,
	/** Effectively immutable data within a session (ASO search results cache). */
	long: 5 * 60 * 1000,
} as const;

export function makeQueryClient() {
	return new QueryClient({
		defaultOptions: {
			queries: {
				// Default: treat data as fresh for 30 s to avoid refetch waterfalls
				staleTime: STALE.short,
			},
			dehydrate: {
				serializeData: superjson.serialize,
				// Dehydrate completed queries so HydrationBoundary can send them to the client.
				// We await prefetch in RSC, so queries are settled before dehydrate.
				shouldDehydrateQuery: defaultShouldDehydrateQuery,
			},
			hydrate: {
				deserializeData: superjson.deserialize,
			},
		},
	});
}
