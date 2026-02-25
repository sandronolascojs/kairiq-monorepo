import type { SearchParams } from "nuqs/server";
import { Suspense } from "react";
import { loadSearchPageParams } from "@/lib/search-params";
import { HydrateClient, prefetch, trpc } from "@/lib/trpc-server";
import { SearchClient } from "./search-client";

type PageProps = { searchParams: Promise<SearchParams> };

export default async function SearchPage({ searchParams }: PageProps) {
	const { q, country } = await loadSearchPageParams(searchParams);
	const effectiveCountry = country || "US";

	// Full SSR first load: await all prefetches so HTML is sent with data in the cache.
	// Client useQuery() will read from hydrated cache (same queryKeys as below).
	const prefetches = [
		prefetch(trpc.apps.listAll.queryOptions()),
		prefetch(
			trpc.charts.getTopCharts.queryOptions({ country: effectiveCountry }),
		),
	];
	if (q) {
		prefetches.push(
			prefetch(
				trpc.aso.searchApps.queryOptions({
					term: q,
					country: effectiveCountry,
					limit: 200,
				}),
			),
		);
	}
	await Promise.all(prefetches);

	return (
		<HydrateClient>
			<Suspense>
				<SearchClient />
			</Suspense>
		</HydrateClient>
	);
}
