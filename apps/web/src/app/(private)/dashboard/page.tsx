import type { SearchParams } from "nuqs/server";
import { Suspense } from "react";
import { loadDashboardPageParams } from "@/lib/search-params";
import { HydrateClient, prefetch, trpc } from "@/lib/trpc-server";
import { DashboardClient } from "./dashboard-client";

type PageProps = { searchParams: Promise<SearchParams> };

export default async function DashboardPage({ searchParams }: PageProps) {
	const { page } = await loadDashboardPageParams(searchParams);
	await Promise.all([
		prefetch(trpc.tracking.getDashboardStats.queryOptions()),
		prefetch(trpc.tracking.getRecentChanges.queryOptions({ page, limit: 10 })),
	]);

	return (
		<HydrateClient>
			{/* nuqs-suspense: DashboardClient uses useQueryState → wrap in Suspense */}
			<Suspense>
				<DashboardClient />
			</Suspense>
		</HydrateClient>
	);
}
