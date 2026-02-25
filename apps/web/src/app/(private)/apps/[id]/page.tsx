import type { SearchParams } from "nuqs/server";
import { Suspense } from "react";
import { loadAppDetailPageParams } from "@/lib/search-params";
import { HydrateClient, prefetch, trpc } from "@/lib/trpc-server";
import { AppDetailClient } from "./app-detail-client";

type PageProps = {
	params: Promise<{ id: string }>;
	searchParams: Promise<SearchParams>;
};

export default async function AppDetailPage({
	params,
	searchParams,
}: PageProps) {
	const { id } = await params;
	const { page } = await loadAppDetailPageParams(searchParams);

	await Promise.all([
		prefetch(trpc.apps.getById.queryOptions({ id })),
		prefetch(trpc.keywords.listByApp.queryOptions({ trackedAppId: id, page })),
		prefetch(trpc.keywords.listAllByApp.queryOptions({ trackedAppId: id })),
	]);

	return (
		<HydrateClient>
			{/* nuqs-suspense: AppDetailClient uses useQueryState → wrap in Suspense */}
			<Suspense>
				<AppDetailClient appId={id} />
			</Suspense>
		</HydrateClient>
	);
}
