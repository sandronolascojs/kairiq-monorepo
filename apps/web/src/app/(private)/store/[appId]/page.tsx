import type { SearchParams } from "nuqs/server";
import { Suspense } from "react";
import { loadStoreDetailPageParams } from "@/lib/search-params";
import { HydrateClient, prefetch, trpc } from "@/lib/trpc-server";
import { StoreDetailClient } from "./store-detail-client";

type PageProps = {
	params: Promise<{ appId: string }>;
	searchParams: Promise<SearchParams>;
};

export default async function StoreAppDetailPage({
	params,
	searchParams,
}: PageProps) {
	const { appId } = await params;
	const { country } = await loadStoreDetailPageParams(searchParams);

	await Promise.all([
		prefetch(trpc.apps.getItunesDetail.queryOptions({ appId, country })),
		prefetch(trpc.apps.listAll.queryOptions()),
	]);

	return (
		<HydrateClient>
			<Suspense>
				<StoreDetailClient appId={appId} country={country} />
			</Suspense>
		</HydrateClient>
	);
}
