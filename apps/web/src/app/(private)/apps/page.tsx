import type { SearchParams } from "nuqs/server";
import { Suspense } from "react";
import { loadAppsPageParams } from "@/lib/search-params";
import { HydrateClient, prefetch, trpc } from "@/lib/trpc-server";
import { AppsClient } from "./apps-client";

type PageProps = { searchParams: Promise<SearchParams> };

export default async function AppsPage({ searchParams }: PageProps) {
	const { page } = await loadAppsPageParams(searchParams);
	await prefetch(trpc.apps.list.queryOptions({ page }));

	return (
		<HydrateClient>
			{/* nuqs-suspense: AppsClient uses useQueryState → wrap in Suspense */}
			<Suspense>
				<AppsClient />
			</Suspense>
		</HydrateClient>
	);
}
