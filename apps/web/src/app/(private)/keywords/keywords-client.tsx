"use client";

import {
	Globe,
	KeyRound,
	Search,
	Star,
	TrendingUp,
	Trophy,
	X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useQueryState } from "nuqs";
import { memo, useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { DataPagination } from "@/components/ui/data-pagination";
import { SearchFilterInput } from "@/components/ui/search-input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import {
	getCountry,
	getCountryFlag,
	PINNED_COUNTRY_CODES,
} from "@/config/constants";
import {
	useAppsListAll,
} from "@/features/my-apps/api";
import { DEFAULT_COUNTRY, type CountryCode } from "@kairiq-monorepo/api";
import {
	useKeywordsListAll,
	useKeywordsListByApp,
	useKeywordsBest,
	useKeywordsScrape,
	useKeywordsToggleFavorite,
} from "@/features/keywords/api";
import { STALE } from "@/lib/query-client";
import { keywordsPageParams } from "@/lib/search-params";
import { cn } from "@/lib/utils";

// ─── Hoisted static JSX ──────────────────────────────────────────────────────

const KEYWORDS_TABLE_HEADER = (
	<TableHeader>
		<TableRow>
			<TableHead>Keyword</TableHead>
			<TableHead>Country</TableHead>
			<TableHead className="text-right">Latest Rank</TableHead>
			<TableHead>Status</TableHead>
		</TableRow>
	</TableHeader>
);

const KEYWORDS_SKELETON = (
	<Card>
		<CardContent className="pt-6">
			<Table aria-label="Loading keywords" aria-busy="true">
				{KEYWORDS_TABLE_HEADER}
				<TableBody>
					{Array.from({ length: 4 }).map((_, i) => (
						<TableRow key={i}>
							<TableCell>
								<Skeleton className="h-4 w-32" />
							</TableCell>
							<TableCell>
								<Skeleton className="h-4 w-10" />
							</TableCell>
							<TableCell className="text-right">
								<Skeleton className="ml-auto h-4 w-8" />
							</TableCell>
							<TableCell>
								<Skeleton className="h-5 w-16 rounded-full" />
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</CardContent>
	</Card>
);

// ─── Memoized rows ────────────────────────────────────────────────────────────

const KeywordRow = memo(function KeywordRow({
	kw,
}: {
	kw: {
		id: string;
		keyword: string;
		country: string;
		isActive: boolean;
		snapshots: { rankPosition: number | null }[];
	};
}) {
	const latest = kw.snapshots[0];
	return (
		<TableRow>
			<TableCell className="font-medium">{kw.keyword}</TableCell>
			<TableCell>
				{getCountryFlag(kw.country)} {kw.country}
			</TableCell>
			<TableCell className="text-right font-mono">
				{latest?.rankPosition ?? "—"}
			</TableCell>
			<TableCell>
				<Badge variant={kw.isActive ? "default" : "secondary"}>
					{kw.isActive ? "Active" : "Paused"}
				</Badge>
			</TableCell>
		</TableRow>
	);
});

const BestKeywordRow = memo(function BestKeywordRow({
	kw,
}: {
	kw: {
		id: string;
		keyword: string;
		country: string;
		appName: string;
		appIconUrl: string;
		trackedAppId: string;
		rankPosition: number | null;
		rankChange: string | null;
		checkedAt: Date;
	};
}) {
	const rankColor =
		kw.rankPosition !== null && kw.rankPosition <= 3
			? "text-amber-500 font-bold"
			: kw.rankPosition !== null && kw.rankPosition <= 10
				? "text-green-600 font-semibold"
				: "";

	return (
		<TableRow>
			<TableCell>
				<div className="flex items-center gap-2">
					<Image
						src={kw.appIconUrl}
						alt=""
						width={20}
						height={20}
						className="shrink-0 rounded"
						unoptimized
					/>
					<Link
						href={`/apps/${kw.trackedAppId}`}
						className="max-w-[140px] truncate font-medium text-sm hover:underline"
					>
						{kw.appName}
					</Link>
				</div>
			</TableCell>
			<TableCell className="font-medium">{kw.keyword}</TableCell>
			<TableCell>
				{getCountryFlag(kw.country)} {kw.country}
			</TableCell>
			<TableCell className={cn("text-right font-mono text-base", rankColor)}>
				{kw.rankPosition ?? "—"}
			</TableCell>
			<TableCell>
				{kw.rankChange === "IMPROVED" ? (
					<Badge className="bg-green-600 text-white text-xs">↑ Up</Badge>
				) : kw.rankChange === "DROPPED" ? (
					<Badge variant="destructive" className="text-xs">
						↓ Down
					</Badge>
				) : kw.rankChange === "NEW" ? (
					<Badge className="bg-blue-600 text-white text-xs">New</Badge>
				) : (
					<Badge variant="secondary" className="text-xs">
						—
					</Badge>
				)}
			</TableCell>
		</TableRow>
	);
});

// ─── Types ────────────────────────────────────────────────────────────────────

type TopAppEntry = {
	position: number;
	appId: string;
	appName: string;
	developerName?: string | null;
	iconUrl?: string | null;
	rating?: number | null;
	ratingCount?: number | null;
};

type KeywordItem = {
	keyword: string;
	countries: string[];
	countryCount: number;
	isFavorite: boolean;
	popularity: number | null;
	difficulty: number | null;
	opportunity: number | null;
	trendDirection: "up" | "down" | "stable" | "new";
	popularityDelta: number;
	metricsUpdatedAt: Date | string | null;
	topApps: TopAppEntry[];
	position: number | null;
};

// ─── Metric bar ───────────────────────────────────────────────────────────────

function MetricBar({
	value,
	colorClass,
}: {
	value: number;
	colorClass: string;
}) {
	return (
		<div className="h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-muted">
			<div
				className={cn("h-full rounded-full transition-all", colorClass)}
				style={{ width: `${Math.min(100, value)}%` }}
			/>
		</div>
	);
}

function popularityColor(v: number) {
	if (v >= 70) return "bg-green-500";
	if (v >= 40) return "bg-yellow-400";
	return "bg-yellow-300";
}

function difficultyColor(v: number) {
	if (v >= 70) return "bg-red-500";
	if (v >= 40) return "bg-orange-400";
	return "bg-emerald-500";
}

// ─── Keyword Row for Explore tab (like search apps style) ───────────────────────

const KeywordExploreRow = memo(function KeywordExploreRow({
	item,
	onToggleFavorite,
	isTogglingFavorite,
}: {
	item: KeywordItem;
	onToggleFavorite: () => void;
	isTogglingFavorite: boolean;
}) {
	const MAX_ICONS = 6;

	return (
		<div className="group relative flex items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/40">
			{/* Star / Favorite */}
			<button
				className={cn(
					"shrink-0 rounded p-1 transition-colors",
					item.isFavorite
						? "text-amber-400"
						: "text-muted-foreground/30 group-hover:text-amber-400",
				)}
				onClick={(e) => {
					e.stopPropagation();
					e.preventDefault();
					onToggleFavorite();
				}}
				disabled={isTogglingFavorite}
				aria-label={
					item.isFavorite
						? `Unfavorite ${item.keyword}`
						: `Favorite ${item.keyword}`
				}
			>
				<Star
					className={cn("h-4 w-4", item.isFavorite && "fill-amber-400")}
					aria-hidden="true"
				/>
			</button>

			{/* Keyword name */}
			<Link
				href={`/keywords/${encodeURIComponent(item.keyword)}`}
				className="min-w-0 flex-1"
			>
				<p className="truncate font-semibold text-foreground text-sm leading-tight transition-colors group-hover:text-primary">
					{item.keyword}
				</p>
				{item.metricsUpdatedAt && (
					<p className="mt-0.5 truncate text-muted-foreground text-xs">
						{item.countryCount} countries
					</p>
				)}
			</Link>

			{/* Metrics */}
			<div className="hidden items-center gap-4 sm:flex">
				{/* Popularity */}
				<div className="flex w-28 items-center gap-2">
					<span className="font-medium text-[10px] text-muted-foreground uppercase">
						Pop
					</span>
					{item.popularity !== null ? (
						<>
							<span className="font-semibold text-sm tabular-nums">
								{item.popularity}
							</span>
							<div className="min-w-0 flex-1">
								<MetricBar
									value={item.popularity}
									colorClass={popularityColor(item.popularity)}
								/>
							</div>
						</>
					) : (
						<span className="text-muted-foreground/40 text-xs">—</span>
					)}
				</div>

				{/* Difficulty */}
				<div className="flex w-28 items-center gap-2">
					<span className="font-medium text-[10px] text-muted-foreground uppercase">
						Diff
					</span>
					{item.difficulty !== null ? (
						<>
							<span className="font-semibold text-sm tabular-nums">
								{item.difficulty}
							</span>
							<div className="min-w-0 flex-1">
								<MetricBar
									value={item.difficulty}
									colorClass={difficultyColor(item.difficulty)}
								/>
							</div>
						</>
					) : (
						<span className="text-muted-foreground/40 text-xs">—</span>
					)}
				</div>
			</div>

			{/* Position badge */}
			{item.position !== null ? (
				<Badge
					className={cn(
						"hidden shrink-0 font-bold text-xs tabular-nums md:inline-flex",
						item.position <= 3
							? "bg-amber-500 text-white hover:bg-amber-600"
							: item.position <= 10
								? "bg-green-600 text-white hover:bg-green-700"
								: "bg-muted text-muted-foreground",
					)}
				>
					#{item.position}
				</Badge>
			) : (
				<Badge
					variant="outline"
					className="hidden shrink-0 text-muted-foreground/40 text-xs md:inline-flex"
				>
					#—
				</Badge>
			)}

			{/* App icons + View button */}
			<div className="ml-2 flex items-center gap-2">
				{/* App icons */}
				<div className="hidden items-center gap-0.5 lg:flex">
					{item.topApps
						.slice(0, MAX_ICONS)
						.map((app) =>
							app.iconUrl ? (
								<Image
									key={app.appId}
									src={app.iconUrl}
									alt=""
									width={24}
									height={24}
									className="shrink-0 rounded-[6px]"
									unoptimized
								/>
							) : null,
						)}
					{item.topApps.length > MAX_ICONS && (
						<span className="ml-0.5 text-[10px] text-muted-foreground/50 tabular-nums">
							+{item.topApps.length - MAX_ICONS}
						</span>
					)}
				</div>

				{/* View button */}
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="sm"
							variant="outline"
							className="h-8 gap-1.5 text-xs"
							asChild
						>
							<Link href={`/keywords/${encodeURIComponent(item.keyword)}`}>
								View
							</Link>
						</Button>
					</TooltipTrigger>
					<TooltipContent>View keyword details</TooltipContent>
				</Tooltip>
			</div>
		</div>
	);
});

// ─── Keyword Explorer (Astro-style dense table) ────────────────────────────────

function KeywordExplorer() {
	const [search, setSearch] = useState("");
	const [debouncedSearch, setDebouncedSearch] = useState("");
	const [onlyFavorites, setOnlyFavorites] = useState(false);
	const [selectedCountry, setSelectedCountry] = useQueryState(
		"country",
		keywordsPageParams.country,
	);
	const [selectedAppId, setSelectedAppId] = useQueryState(
		"appId",
		keywordsPageParams.appId,
	);
	const [explorerPage, setExplorerPage] = useQueryState(
		"explorerPage",
		keywordsPageParams.explorerPage,
	);
	const inputRef = useRef<HTMLInputElement>(null);
	const [scrapeInput, setScrapeInput] = useState("");
	const [scrapingKeyword, setScrapingKeyword] = useState<string | null>(null);

	const country: CountryCode = (selectedCountry ?? DEFAULT_COUNTRY) as CountryCode;
	const PAGE_SIZE = 50;

	const handleSearchChange = useCallback(
		(val: string) => {
			setSearch(val);
			void setExplorerPage(1);
			const timer = setTimeout(() => setDebouncedSearch(val), 300);
			return () => clearTimeout(timer);
		},
		[setExplorerPage],
	);

	const apps = useAppsListAll({ staleTime: STALE.medium });
	const selectedApp = apps.data?.find((a) => a.id === selectedAppId);

	const keywordsQuery = useKeywordsListAll(
		{
			search: debouncedSearch,
			onlyFavorites,
			country,
			trackedAppId: selectedAppId ?? undefined,
			limit: PAGE_SIZE,
			offset: ((explorerPage ?? 1) - 1) * PAGE_SIZE,
		},
		{ staleTime: STALE.medium },
	);

	const toggleFavorite = useKeywordsToggleFavorite();

	const scrapeKeyword = useKeywordsScrape();

	const handleScrapeSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
		e.preventDefault();
		const term = scrapeInput.trim().toLowerCase();
		if (!term || scrapeKeyword.isPending) return;
		setScrapingKeyword(term);
		scrapeKeyword.mutate(
			{
				keyword: term,
				country,
				addToFavorites: true,
				allCountries: true,
			},
			{
				onSuccess: (_data, vars) => {
					toast.success(
						`Analyzing "${vars.keyword}" — data will be available shortly`,
					);
					setScrapeInput("");
					setSearch(vars.keyword);
					setDebouncedSearch(vars.keyword);
				},
				onError: (err) => toast.error(err.message),
				onSettled: () => setScrapingKeyword(null),
			},
		);
	};

	const items = keywordsQuery.data?.items ?? [];
	const total = keywordsQuery.data?.total ?? 0;
	const totalPages = Math.ceil(total / PAGE_SIZE);

	// Build country options — pinned countries for selector
	const countryOptions = PINNED_COUNTRY_CODES as readonly string[];

	return (
		<div className="space-y-3">
			{/* Top toolbar */}
			<div className="flex flex-wrap items-center gap-2">
				{/* Scrape new keyword form */}
				<form
					onSubmit={handleScrapeSubmit}
					className="flex min-w-0 flex-1 items-center gap-2"
				>
					<div className="relative min-w-0 flex-1">
						<Search
							className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
							aria-hidden="true"
						/>
						<input
							type="text"
							value={scrapeInput}
							onChange={(e) => setScrapeInput(e.target.value)}
							placeholder="Add keyword to analyze…"
							className="h-9 w-full rounded-lg border bg-background pr-3 pl-9 text-sm outline-none focus:ring-2 focus:ring-ring/40"
							disabled={scrapeKeyword.isPending}
						/>
					</div>
					<Button
						type="submit"
						size="sm"
						disabled={!scrapeInput.trim() || scrapeKeyword.isPending}
					>
						{scrapeKeyword.isPending ? (
							<>
								<span
									className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
									aria-hidden="true"
								/>
								Analyzing...
							</>
						) : (
							"Analyze"
						)}
					</Button>
				</form>

				{/* App selector */}
				<Select
					value={selectedAppId ?? "__all__"}
					onValueChange={(v) => setSelectedAppId(v === "__all__" ? null : v)}
				>
					<SelectTrigger className="h-9 w-[180px]" aria-label="Filter by app">
						{selectedApp ? (
							<div className="flex min-w-0 items-center gap-1.5">
								<Image
									src={selectedApp.iconUrl}
									alt=""
									width={16}
									height={16}
									className="shrink-0 rounded"
									unoptimized
								/>
								<span className="truncate text-sm">{selectedApp.appName}</span>
							</div>
						) : (
							<SelectValue placeholder="All apps" />
						)}
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="__all__">
							<div className="flex items-center gap-1.5">
								<Globe className="h-4 w-4 text-muted-foreground" />
								All apps
							</div>
						</SelectItem>
						{apps.data?.map((app) => (
							<SelectItem key={app.id} value={app.id}>
								<div className="flex items-center gap-2">
									<Image
										src={app.iconUrl}
										alt=""
										width={16}
										height={16}
										className="rounded"
										unoptimized
									/>
									{app.appName}
								</div>
							</SelectItem>
						))}
					</SelectContent>
				</Select>

				{/* Country selector */}
				<Select
					value={country}
					onValueChange={(v) => {
						void setSelectedCountry(v);
						void setExplorerPage(1);
					}}
				>
					<SelectTrigger className="h-9 w-[100px]" aria-label="Select country">
						<SelectValue>
							{getCountry(country)?.flag} {country}
						</SelectValue>
					</SelectTrigger>
					<SelectContent>
						{countryOptions.map((c) => (
							<SelectItem key={c} value={c}>
								{getCountry(c)?.flag ?? "🏳"} {c}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>

			{scrapingKeyword && (
				<div className="flex items-center gap-2 rounded-lg border bg-primary/5 px-3 py-2 text-sm">
					<span
						className="h-3 w-3 animate-spin rounded-full border-2 border-primary border-t-transparent"
						aria-hidden="true"
					/>
					<span>
						Analyzing <strong>&ldquo;{scrapingKeyword}&rdquo;</strong>…
					</span>
				</div>
			)}

			{/* Filter bar */}
			<div className="flex items-center gap-2">
				<SearchFilterInput
					value={search}
					onChange={handleSearchChange}
					placeholder="Filter keywords…"
					inputRef={inputRef}
					className="flex-1"
				/>
				<button
					onClick={() => {
						setOnlyFavorites(!onlyFavorites);
						void setExplorerPage(1);
					}}
					className={cn(
						"inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 py-2 font-medium text-xs transition-colors",
						onlyFavorites
							? "border-amber-400 bg-amber-400/10 text-amber-600 dark:text-amber-400"
							: "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground",
					)}
					aria-pressed={onlyFavorites}
				>
					<Star
						className={cn(
							"h-3 w-3",
							onlyFavorites && "fill-amber-400 text-amber-400",
						)}
					/>
					Favorites
					{onlyFavorites && <X className="ml-0.5 h-2.5 w-2.5" />}
				</button>
			</div>

			{/* Keyword list */}
			<div className="overflow-hidden rounded-xl border bg-background shadow-sm">
				{/* Header */}
				<div className="flex items-center justify-between border-b bg-muted/20 px-4 py-3">
					<span className="font-semibold text-muted-foreground text-sm">
						{keywordsQuery.isLoading ? (
							<Skeleton className="h-4 w-24" />
						) : (
							<>
								<TrendingUp
									className="mr-1.5 inline h-3.5 w-3.5"
									aria-hidden="true"
								/>
								{total.toLocaleString()} keywords
							</>
						)}
					</span>
					<div className="hidden items-center gap-4 font-medium text-[10px] text-muted-foreground uppercase sm:flex">
						<span>Pop</span>
						<span>Diff</span>
						<span>#</span>
					</div>
				</div>

				{/* List */}
				{keywordsQuery.isLoading ? (
					<div className="divide-y divide-border">
						{Array.from({ length: 10 }).map((_, i) => (
							<div key={i} className="flex items-center gap-4 px-4 py-3">
								<Skeleton className="h-4 w-4 shrink-0 rounded" />
								<div className="min-w-0 flex-1 space-y-1.5">
									<Skeleton className="h-4 w-40" />
									<Skeleton className="h-3 w-20" />
								</div>
								<Skeleton className="hidden h-3 w-24 sm:block" />
								<Skeleton className="hidden h-3 w-24 sm:block" />
								<Skeleton className="hidden h-5 w-10 rounded-full md:block" />
								<Skeleton className="hidden h-6 w-16 lg:block" />
							</div>
						))}
					</div>
				) : items.length === 0 ? (
					<div className="py-16 text-center">
						{onlyFavorites ? (
							<div className="flex flex-col items-center gap-2">
								<Star className="h-9 w-9 text-muted-foreground/30" />
								<p className="font-medium text-sm">No favorites yet</p>
								<p className="text-muted-foreground text-xs">
									Star keywords to save them here.
								</p>
							</div>
						) : (
							<div className="flex flex-col items-center gap-2">
								<Search className="h-9 w-9 text-muted-foreground/30" />
								<p className="font-medium text-sm">
									No keywords found for {country}
								</p>
								<p className="text-muted-foreground text-xs">
									Run{" "}
									<code className="rounded bg-muted px-1">
										pnpm data:scrape
									</code>{" "}
									to populate keyword data.
								</p>
							</div>
						)}
					</div>
				) : (
					<div
						className="divide-y divide-border"
						role="list"
						aria-label="Keywords"
					>
						{items.map((item) => (
							<div key={item.keyword} role="listitem">
								<KeywordExploreRow
									item={item as KeywordItem}
									onToggleFavorite={() =>
										toggleFavorite.mutate(
											{ keyword: item.keyword, country },
											{
												onSuccess: (data, vars) =>
													toast.success(
														data.isFavorite
															? `"${vars.keyword}" added to favorites`
															: `"${vars.keyword}" removed from favorites`,
													),
												onError: (err) => toast.error(err.message),
											},
										)
									}
									isTogglingFavorite={
										toggleFavorite.isPending &&
										toggleFavorite.variables?.keyword === item.keyword
									}
								/>
							</div>
						))}
					</div>
				)}

				{/* Pagination */}
				{totalPages > 1 && (
					<div className="border-t px-4 py-3">
						<DataPagination
							page={explorerPage ?? 1}
							totalPages={totalPages}
							onPageChange={(p) => {
								void setExplorerPage(p);
							}}
						/>
					</div>
				)}
			</div>
		</div>
	);
}

// ─── Main KeywordsClient ──────────────────────────────────────────────────────

export function KeywordsClient() {
	const [selectedAppId, setSelectedAppId] = useQueryState(
		"appId",
		keywordsPageParams.appId,
	);
	const [page, setPage] = useQueryState("page", keywordsPageParams.page);
	const [countryParam] = useQueryState("country", keywordsPageParams.country);
	const country: CountryCode = (countryParam ?? DEFAULT_COUNTRY) as CountryCode;

	const apps = useAppsListAll({ staleTime: STALE.medium });
	const selectedApp = apps.data?.find((a) => a.id === selectedAppId);

	const keywords = useKeywordsListByApp(
		{
			trackedAppId: selectedAppId ?? "",
			page: page ?? 1,
		},
		{ enabled: !!selectedAppId, staleTime: STALE.medium },
	);

	const bestKeywords = useKeywordsBest({ limit: 50 }, { staleTime: STALE.medium });

	return (
		<div className="space-y-6">
			<div>
				<h1 className="font-bold text-2xl">Keywords</h1>
				<p className="text-muted-foreground">
					Track, discover and analyse App Store keywords
				</p>
			</div>

			<Tabs defaultValue="explore">
				<TabsList aria-label="Keywords views">
					<TabsTrigger value="explore">
						<Search className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
						Explore
					</TabsTrigger>
					<TabsTrigger value="best">
						<Trophy className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
						Best Rankings
					</TabsTrigger>
					<TabsTrigger value="browse">
						<KeyRound className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
						Browse by App
					</TabsTrigger>
				</TabsList>

				{/* ── Explore tab ───────────────────────────────────────────────── */}
				<TabsContent value="explore" className="mt-4">
					<KeywordExplorer />
				</TabsContent>

				{/* ── Best Rankings tab ─────────────────────────────────────────── */}
				<TabsContent value="best" className="mt-4">
					{bestKeywords.isLoading ? (
						<Card>
							<CardContent className="pt-6">{KEYWORDS_SKELETON}</CardContent>
						</Card>
					) : bestKeywords.data && bestKeywords.data.length > 0 ? (
						<Card>
							<CardHeader>
								<CardTitle className="flex items-center gap-2 text-base">
									<Trophy
										className="h-4 w-4 text-amber-500"
										aria-hidden="true"
									/>
									Your Top Ranked Keywords
								</CardTitle>
								<CardDescription>
									{bestKeywords.data.length} keywords with active rankings
									across all apps
								</CardDescription>
							</CardHeader>
							<CardContent>
								<Table aria-label="Best ranked keywords">
									<TableHeader>
										<TableRow>
											<TableHead>App</TableHead>
											<TableHead>Keyword</TableHead>
											<TableHead>Country</TableHead>
											<TableHead className="text-right">Rank</TableHead>
											<TableHead>Trend</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{bestKeywords.data.map((kw) => (
											<BestKeywordRow
												key={kw.id}
												kw={{
													...kw,
													rankPosition: kw.position,
													rankChange: kw.trendDirection ?? null,
													checkedAt: new Date(kw.updatedAt),
												}}
											/>
										))}
									</TableBody>
								</Table>
							</CardContent>
						</Card>
					) : (
						<Card>
							<CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
								<TrendingUp
									className="h-10 w-10 text-muted-foreground"
									aria-hidden="true"
								/>
								<p className="font-medium">No rankings yet</p>
								<p className="text-muted-foreground text-sm">
									Add keywords to your apps and run tracking to see your best
									rankings here.
								</p>
							</CardContent>
						</Card>
					)}
				</TabsContent>

				{/* ── Browse by App tab ─────────────────────────────────────────── */}
				<TabsContent value="browse" className="mt-4 space-y-4">
					<Card>
						<CardHeader>
							<CardTitle className="text-base">Filter by App</CardTitle>
						</CardHeader>
						<CardContent>
							<Select
								value={selectedAppId ?? ""}
								onValueChange={(v) => setSelectedAppId(v || null)}
							>
								<SelectTrigger
									className="w-[300px]"
									aria-label="Select an app to view its keywords"
								>
									<SelectValue placeholder="Select an app…" />
								</SelectTrigger>
								<SelectContent>
									{apps.data?.map((app) => (
										<SelectItem key={app.id} value={app.id}>
											<div className="flex items-center gap-2">
												<Image
													src={app.iconUrl}
													alt=""
													width={20}
													height={20}
													className="rounded"
													unoptimized
												/>
												{app.appName}
											</div>
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</CardContent>
					</Card>

					{selectedAppId && keywords.isLoading ? (
						KEYWORDS_SKELETON
					) : keywords.data && keywords.data.items.length > 0 ? (
						<Card>
							<CardHeader>
								<CardTitle>Tracked Keywords</CardTitle>
								<CardDescription>
									{keywords.data.total} keywords
								</CardDescription>
							</CardHeader>
							<CardContent>
								<Table
									aria-label={`Keywords for ${selectedApp?.appName ?? "selected app"}`}
								>
									{KEYWORDS_TABLE_HEADER}
									<TableBody>
										{keywords.data.items.map((kw) => (
											<KeywordRow key={kw.id} kw={kw} />
										))}
									</TableBody>
								</Table>
							</CardContent>
						</Card>
					) : selectedAppId && keywords.data?.items.length === 0 ? (
						<Card>
							<CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
								<KeyRound
									className="h-10 w-10 text-muted-foreground"
									aria-hidden="true"
								/>
								<p className="font-medium">No keywords for this app</p>
								<p className="text-muted-foreground text-sm">
									Go to the{" "}
									<Link
										href={`/apps/${selectedAppId}`}
										className="text-primary underline"
									>
										app detail page
									</Link>{" "}
									to add keywords.
								</p>
							</CardContent>
						</Card>
					) : !selectedAppId ? (
						<Card>
							<CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
								<KeyRound
									className="h-10 w-10 text-muted-foreground"
									aria-hidden="true"
								/>
								<p className="font-medium">Select an app</p>
								<p className="text-muted-foreground text-sm">
									Choose an app above to view its keywords.
								</p>
							</CardContent>
						</Card>
					) : null}

					{keywords.data && keywords.data.totalPages > 1 ? (
						<DataPagination
							page={keywords.data.page}
							totalPages={keywords.data.totalPages}
							onPageChange={(p) => setPage(p)}
						/>
					) : null}
				</TabsContent>
			</Tabs>
		</div>
	);
}
