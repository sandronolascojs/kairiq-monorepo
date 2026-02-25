import type { SearchParams } from "nuqs/server";
import { Suspense } from "react";
import { loadKeywordsPageParams } from "@/lib/search-params";
import { HydrateClient, prefetch, trpc } from "@/lib/trpc-server";
import { KeywordsClient } from "./keywords-client";

const EXPLORER_PAGE_SIZE = 50;

type PageProps = { searchParams: Promise<SearchParams> };

export default async function KeywordsPage({ searchParams }: PageProps) {
	const { explorerPage } = await loadKeywordsPageParams(searchParams);

	await Promise.all([
		prefetch(trpc.apps.listAll.queryOptions()),
		prefetch(trpc.keywords.getBestKeywords.queryOptions({ limit: 50 })),
		// Prefetch the Explorer tab with the page from URL (defaults to 1)
		prefetch(
			trpc.keywords.listAllKeywords.queryOptions({
				country: "US",
				search: "",
				onlyFavorites: false,
				limit: EXPLORER_PAGE_SIZE,
				offset: (explorerPage - 1) * EXPLORER_PAGE_SIZE,
			}),
		),
	]);

	return (
		<HydrateClient>
			{/* nuqs-suspense: KeywordsClient uses useQueryState → wrap in Suspense */}
			<Suspense>
				<KeywordsClient />
			</Suspense>
		</HydrateClient>
	);
}
