import type { SearchParams } from "nuqs/server";
import { Suspense } from "react";
import { loadKeywordDetailPageParams } from "@/lib/search-params";
import { HydrateClient, prefetch, trpc } from "@/lib/trpc-server";
import { KeywordDetailClient } from "./keyword-detail-client";

type PageProps = {
	params: Promise<{ keyword: string }>;
	searchParams: Promise<SearchParams>;
};

export default async function KeywordDetailPage({
	params,
	searchParams,
}: PageProps) {
	const { keyword: rawKeyword } = await params;
	const keyword = decodeURIComponent(rawKeyword).toLowerCase().trim();
	const { country, appsPage } = await loadKeywordDetailPageParams(searchParams);

	await Promise.all([
		// Prefetch keyword detail (countries + metrics) and tracked apps
		prefetch(trpc.keywords.getKeywordDetail.queryOptions({ keyword })),
		prefetch(trpc.apps.listAll.queryOptions()),
		// Prefetch paginated apps for the selected country (SSR)
		prefetch(
			trpc.keywords.getKeywordApps.queryOptions({
				keyword,
				country: country || "US",
				page: appsPage,
				pageSize: 50,
			}),
		),
	]);

	return (
		<HydrateClient>
			<Suspense>
				<KeywordDetailClient keyword={keyword} />
			</Suspense>
		</HydrateClient>
	);
}
