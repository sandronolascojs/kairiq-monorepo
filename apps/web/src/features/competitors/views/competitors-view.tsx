"use client";

import { memo, useState } from "react";
import { useQueryState } from "nuqs";
import {
	useCompetitorsDelete,
	useCompetitorsList,
	useSuggestionsCompetitorKeywords,
	useSuggestionsKeywordOverlap,
} from "@/features/competitors/api";
import { competitorsPageParams } from "@/lib/search-params";
import Image from "next/image";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { Trash2, ExternalLink, Users, KeyRound, ArrowUpDown } from "lucide-react";
import { getCountryFlag } from "@/config/constants";
import { DataPagination } from "@/components/ui/data-pagination";
import { STALE } from "@/lib/query-client";

const COMPETITORS_TABLE_HEADER = (
	<TableHeader>
		<TableRow>
			<TableHead>App</TableHead>
			<TableHead>Developer</TableHead>
			<TableHead>Category</TableHead>
			<TableHead>Country</TableHead>
			<TableHead className="w-24">Actions</TableHead>
		</TableRow>
	</TableHeader>
);

const COMPETITORS_SKELETON = (
	<Card>
		<CardContent className="pt-6">
			<Table aria-busy="true" aria-label="Loading competitors">
				{COMPETITORS_TABLE_HEADER}
				<TableBody>
					{Array.from({ length: 4 }).map((_, i) => (
						<TableRow key={i}>
							<TableCell>
								<div className="flex items-center gap-3">
									<Skeleton className="h-9 w-9 rounded-lg shrink-0" />
									<div className="space-y-1">
										<Skeleton className="h-4 w-32" />
										<Skeleton className="h-3 w-16" />
									</div>
								</div>
							</TableCell>
							<TableCell><Skeleton className="h-4 w-28" /></TableCell>
							<TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
							<TableCell><Skeleton className="h-4 w-12" /></TableCell>
							<TableCell><Skeleton className="h-8 w-16" /></TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</CardContent>
	</Card>
);

const CompetitorRow = memo(function CompetitorRow({
	comp,
	onDelete,
	onSelect,
	isSelected,
}: {
	comp: {
		id: string;
		appId: string;
		appName: string;
		developerName: string;
		iconUrl: string;
		category: string | null;
		country: string;
		appStoreUrl: string;
	};
	onDelete: (id: string) => void;
	onSelect: (appId: string) => void;
	isSelected: boolean;
}) {
	return (
		<TableRow className={isSelected ? "bg-muted/40" : undefined}>
			<TableCell>
				<div className="flex items-center gap-3">
					<Image
						src={comp.iconUrl}
						alt=""
						width={36}
						height={36}
						className="rounded-lg shrink-0"
						unoptimized
					/>
					<div>
						<p className="font-medium text-sm">{comp.appName}</p>
						<p className="text-xs text-muted-foreground">ID: {comp.appId}</p>
					</div>
				</div>
			</TableCell>
			<TableCell className="text-sm text-muted-foreground">
				{comp.developerName}
			</TableCell>
			<TableCell>
				<Badge variant="secondary">{comp.category ?? "—"}</Badge>
			</TableCell>
			<TableCell>
				{getCountryFlag(comp.country)} {comp.country}
			</TableCell>
			<TableCell>
				<div className="flex gap-1">
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								variant={isSelected ? "default" : "ghost"}
								size="sm"
								onClick={() => onSelect(comp.appId)}
								aria-label={`${isSelected ? "Hide" : "Show"} keyword overlap for ${comp.appName}`}
								aria-pressed={isSelected}
							>
								<KeyRound className="h-4 w-4" aria-hidden="true" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>View keyword overlap</TooltipContent>
					</Tooltip>
					<Tooltip>
						<TooltipTrigger asChild>
							<Button variant="ghost" size="sm" asChild>
								<a
									href={comp.appStoreUrl}
									target="_blank"
									rel="noopener noreferrer"
									aria-label={`Open ${comp.appName} in App Store`}
								>
									<ExternalLink className="h-4 w-4" aria-hidden="true" />
								</a>
							</Button>
						</TooltipTrigger>
						<TooltipContent>Open in App Store</TooltipContent>
					</Tooltip>
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								variant="ghost"
								size="sm"
								onClick={() => onDelete(comp.id)}
								aria-label={`Remove ${comp.appName} from competitors`}
							>
								<Trash2
									className="h-4 w-4 text-destructive"
									aria-hidden="true"
								/>
							</Button>
						</TooltipTrigger>
						<TooltipContent>Remove competitor</TooltipContent>
					</Tooltip>
				</div>
			</TableCell>
		</TableRow>
	);
});

function KeywordOverlapPanel({
	competitorAppId,
	competitorName,
}: {
	competitorAppId: string;
	competitorName: string;
}) {
	const overlap = useSuggestionsKeywordOverlap(
		{ competitorAppId },
		{ staleTime: STALE.medium },
	);
	const competitorKeywords = useSuggestionsCompetitorKeywords(
		{ competitorAppId },
		{ staleTime: STALE.medium },
	);

	if (overlap.isLoading || competitorKeywords.isLoading) {
		return (
			<div
				className="space-y-2 py-4"
				aria-busy="true"
				aria-label="Loading keyword data"
			>
				{Array.from({ length: 5 }).map((_, i) => (
					<Skeleton key={i} className="h-8 w-full" />
				))}
			</div>
		);
	}

	return (
		<Tabs defaultValue="overlap">
			<TabsList aria-label="Competitor keyword views">
				<TabsTrigger value="overlap">
					<ArrowUpDown className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
					Keyword Overlap ({overlap.data?.length ?? 0})
				</TabsTrigger>
				<TabsTrigger value="all">
					<KeyRound className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
					All Competitor Keywords ({competitorKeywords.data?.length ?? 0})
				</TabsTrigger>
			</TabsList>

			<TabsContent value="overlap" className="mt-3">
				{overlap.data && overlap.data.length > 0 ? (
					<Table
						aria-label={`Keywords where ${competitorName} and your apps both appear`}
					>
						<TableHeader>
							<TableRow>
								<TableHead>Keyword</TableHead>
								<TableHead>Country</TableHead>
								<TableHead>Your App</TableHead>
								<TableHead className="text-right">Your Rank</TableHead>
								<TableHead className="text-right">Their Rank</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{overlap.data.map((row, i) => (
								<TableRow key={i}>
									<TableCell className="font-medium">{row.keyword}</TableCell>
									<TableCell>
										{getCountryFlag(row.country)} {row.country}
									</TableCell>
									<TableCell className="max-w-[120px] truncate text-sm text-muted-foreground">
										{row.trackedAppName}
									</TableCell>
									<TableCell className="text-right font-mono">
										{row.yourPosition ?? (
											<span className="text-muted-foreground">—</span>
										)}
									</TableCell>
									<TableCell className="text-right font-mono text-orange-600">
										{row.competitorPosition ?? "—"}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				) : (
					<div className="py-8 text-center text-sm text-muted-foreground">
						No overlapping keywords found. Run keyword tracking first to
						populate this data.
					</div>
				)}
			</TabsContent>

			<TabsContent value="all" className="mt-3">
				{competitorKeywords.data && competitorKeywords.data.length > 0 ? (
					<Table
						aria-label={`All keywords where ${competitorName} appears in search results`}
					>
						<TableHeader>
							<TableRow>
								<TableHead>Keyword</TableHead>
								<TableHead>Country</TableHead>
								<TableHead className="text-right">Their Position</TableHead>
								<TableHead>Last Seen</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{competitorKeywords.data.map((row, i) => (
								<TableRow key={i}>
									<TableCell className="font-medium">{row.keyword}</TableCell>
									<TableCell>
										{getCountryFlag(row.country)} {row.country}
									</TableCell>
									<TableCell className="text-right font-mono text-orange-600">
										{row.position}
									</TableCell>
									<TableCell className="text-xs text-muted-foreground">
										{new Date(row.lastChecked).toLocaleDateString()}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				) : (
					<div className="py-8 text-center text-sm text-muted-foreground">
						No data yet. Run keyword tracking — competitor keyword data is mined
						from your rank snapshots.
					</div>
				)}
			</TabsContent>
		</Tabs>
	);
}

export function CompetitorsView() {
	const [page, setPage] = useQueryState("page", competitorsPageParams.page);
	const [selectedCompetitorAppId, setSelectedCompetitorAppId] = useState<
		string | null
	>(null);

	const competitors = useCompetitorsList(
		{ page: page ?? 1 },
		{ staleTime: STALE.medium },
	);
	const deleteCompetitor = useCompetitorsDelete();

	const selectedComp = competitors.data?.items.find(
		(c) => c.appId === selectedCompetitorAppId,
	);

	return (
		<div className="space-y-6">
			<div>
				<h1 className="text-2xl font-bold">Competitors</h1>
				<p className="text-muted-foreground">
					Monitor competitor apps. Add them from the Search page.
				</p>
			</div>

			{competitors.isLoading ? (
				COMPETITORS_SKELETON
			) : competitors.data && competitors.data.items.length > 0 ? (
				<Card>
					<CardContent className="pt-6">
						<Table aria-label="Competitor apps">
							{COMPETITORS_TABLE_HEADER}
							<TableBody>
								{competitors.data.items.map((comp) => (
									<CompetitorRow
										key={comp.id}
										comp={comp}
										onDelete={(id) =>
											deleteCompetitor.mutate(
												{ id },
												{ onSuccess: () => toast.success("Competitor removed") },
											)
										}
										onSelect={(appId) =>
											setSelectedCompetitorAppId((cur) =>
												cur === appId ? null : appId,
											)
										}
										isSelected={selectedCompetitorAppId === comp.appId}
									/>
								))}
							</TableBody>
						</Table>
					</CardContent>
				</Card>
			) : (
				<Card>
					<CardContent className="flex flex-col items-center justify-center py-16">
						<Users
							className="mb-4 h-12 w-12 text-muted-foreground"
							aria-hidden="true"
						/>
						<p className="text-lg font-medium">No competitors saved</p>
						<p className="mb-4 text-sm text-muted-foreground">
							Use the Search page to find and save competitor apps.
						</p>
						<Button variant="outline" asChild>
							<a href="/search">Go to Search</a>
						</Button>
					</CardContent>
				</Card>
			)}

			{competitors.data && competitors.data.totalPages > 1 ? (
				<DataPagination
					page={competitors.data.page}
					totalPages={competitors.data.totalPages}
					onPageChange={(p) => setPage(p)}
				/>
			) : null}

			{selectedCompetitorAppId && selectedComp ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-base">
							<Image
								src={selectedComp.iconUrl}
								alt=""
								width={24}
								height={24}
								className="rounded"
								unoptimized
							/>
							{selectedComp.appName} — Keyword Intelligence
						</CardTitle>
						<CardDescription>
							Keywords where this competitor appears in your rank snapshot
							results
						</CardDescription>
					</CardHeader>
					<CardContent>
						<KeywordOverlapPanel
							competitorAppId={selectedCompetitorAppId}
							competitorName={selectedComp.appName}
						/>
					</CardContent>
				</Card>
			) : null}
		</div>
	);
}
