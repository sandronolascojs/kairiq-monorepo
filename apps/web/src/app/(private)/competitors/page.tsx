import type { SearchParams } from "nuqs/server";
import { Suspense } from "react";
import { loadCompetitorsPageParams } from "@/lib/search-params";
import { HydrateClient, prefetch, trpc } from "@/lib/trpc-server";
import { CompetitorsClient } from "./competitors-client";

type PageProps = { searchParams: Promise<SearchParams> };

export default async function CompetitorsPage({ searchParams }: PageProps) {
	const { page } = await loadCompetitorsPageParams(searchParams);
	await prefetch(trpc.competitors.list.queryOptions({ page }));

	return (
		<HydrateClient>
			{/* nuqs-suspense: CompetitorsClient uses useQueryState → wrap in Suspense */}
			<Suspense>
				<CompetitorsClient />
			</Suspense>
		</HydrateClient>
	);
}
