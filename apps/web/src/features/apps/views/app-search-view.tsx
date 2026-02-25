"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
	ChevronLeft,
	ChevronRight,
	ExternalLink,
	Info,
	LayoutGrid,
	Plus,
	RotateCcw,
	Search,
	SlidersHorizontal,
	Star,
	TrendingUp,
	Users,
	X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useQueryStates } from "nuqs";
import { memo, useId, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { CountrySelector } from "@/components/layout/country-selector";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { getCountry } from "@/config/constants";
import { useAddCompetitorFromSearch, useSearchApps, useTopCharts } from "@/features/apps/api";
import { DEFAULT_COUNTRY, type CountryCode } from "@kairiq-monorepo/api";
import {
	useAppsCreate,
	useAppsListAll,
} from "@/features/my-apps/api";
import { STALE } from "@/lib/query-client";
import { searchPageParams } from "@/lib/search-params";
import type { AppSearchResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
	chartFiltersFromParams,
	DEFAULT_CHART_FILTERS,
	type ChartFiltersFormValues,
} from "../schemas";
import { searchFormSchema, type SearchFormValues } from "../schemas";

const RESULTS_PER_PAGE = 10;
const CHARTS_PER_PAGE = 10;

const SEARCH_HINTS = [
	"meditation app",
	"habit tracker",
	"fitness app",
	"language learning",
	"budget planner",
] as const;

const SKELETON_KEYS = [
	"sk-0",
	"sk-1",
	"sk-2",
	"sk-3",
	"sk-4",
	"sk-5",
	"sk-6",
	"sk-7",
	"sk-8",
	"sk-9",
] as const;

const SKELETON_ROWS = (
	<div className="divide-y divide-border/60" aria-hidden="true">
		{SKELETON_KEYS.map((key) => (
			<div key={key} className="flex items-center gap-4 px-4 py-3.5">
				<Skeleton className="h-5 w-5 shrink-0 rounded" />
				<Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
				<div className="min-w-0 flex-1 space-y-1.5">
					<Skeleton className="h-4 w-44" />
					<Skeleton className="h-3 w-28" />
				</div>
				<Skeleton className="hidden h-5 w-28 rounded-full md:block" />
				<div className="ml-auto flex gap-2">
					<Skeleton className="h-8 w-20 rounded-lg" />
					<Skeleton className="h-8 w-24 rounded-lg" />
				</div>
			</div>
		))}
	</div>
);

const AppRow = memo(function AppRow({
	app,
	country,
	position,
	onTrack,
	onAddCompetitor,
	isTracking,
	isAddingCompetitor,
	trackedAppId,
}: {
	app: AppSearchResult;
	country: string;
	position: number;
	onTrack: () => void;
	onAddCompetitor: () => void;
	isTracking: boolean;
	isAddingCompetitor: boolean;
	trackedAppId?: string;
}) {
	return (
		<li className="group relative flex items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/40">
			<span className="w-6 shrink-0 text-center font-semibold text-muted-foreground text-sm tabular-nums">
				{position}
			</span>

			<Image
				src={app.iconUrl}
				alt=""
				width={44}
				height={44}
				className="h-11 w-11 shrink-0 rounded-xl object-cover"
				unoptimized
			/>

			<div className="min-w-0 flex-1">
				<p className="truncate font-semibold text-foreground text-sm leading-tight">
					{app.appName}
				</p>
				<p className="truncate text-muted-foreground text-xs">
					{app.developerName}
				</p>
			</div>

			{app.category ? (
				<Badge
					variant="secondary"
					className="hidden shrink-0 text-xs md:inline-flex"
				>
					{app.category}
				</Badge>
			) : null}

			{app.averageRating !== null ? (
				<span className="hidden shrink-0 items-center gap-1 text-xs sm:flex">
					<Star
						className="h-3 w-3 fill-amber-400 text-amber-400"
						aria-hidden="true"
					/>
					<span className="font-medium tabular-nums">
						{app.averageRating.toFixed(1)}
					</span>
				</span>
			) : null}

			<div className="ml-2 flex shrink-0 items-center gap-1.5">
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="sm"
							variant="outline"
							className="h-8 gap-1.5 text-xs"
							asChild
						>
							<Link
								href={`/store/${app.appId}?country=${country}`}
								aria-label={`See details for ${app.appName}`}
							>
								<Info className="h-3 w-3" aria-hidden="true" />
								See Details
							</Link>
						</Button>
					</TooltipTrigger>
					<TooltipContent>View full app details</TooltipContent>
				</Tooltip>

				{trackedAppId ? (
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								size="sm"
								variant="ghost"
								className="h-8 gap-1.5 text-xs"
								asChild
							>
								<Link
									href={`/apps/${trackedAppId}`}
									aria-label={`Open dashboard for ${app.appName}`}
								>
									<LayoutGrid className="h-3 w-3" aria-hidden="true" />
									Dashboard
								</Link>
							</Button>
						</TooltipTrigger>
						<TooltipContent>Open app dashboard</TooltipContent>
					</Tooltip>
				) : (
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								size="sm"
								variant="ghost"
								className="h-8 gap-1.5 text-xs"
								onClick={onTrack}
								disabled={isTracking}
								aria-label={`Track ${app.appName}`}
							>
								{isTracking ? (
									<span
										className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent"
										aria-hidden="true"
									/>
								) : (
									<Plus className="h-3 w-3" aria-hidden="true" />
								)}
								Track
							</Button>
						</TooltipTrigger>
						<TooltipContent>Start tracking this app</TooltipContent>
					</Tooltip>
				)}

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="sm"
							variant="ghost"
							className="h-8 gap-1.5 text-muted-foreground text-xs hover:text-foreground"
							onClick={onAddCompetitor}
							disabled={isAddingCompetitor}
							aria-label={`Add ${app.appName} as competitor`}
						>
							{isAddingCompetitor ? (
								<span
									className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent"
									aria-hidden="true"
								/>
							) : (
								<Users className="h-3 w-3" aria-hidden="true" />
							)}
							Competitor
						</Button>
					</TooltipTrigger>
					<TooltipContent>Save as competitor</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<a
							href={app.appStoreUrl}
							target="_blank"
							rel="noopener noreferrer"
							className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
							aria-label={`Open ${app.appName} in App Store`}
						>
							<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
						</a>
					</TooltipTrigger>
					<TooltipContent>Open in App Store</TooltipContent>
				</Tooltip>
			</div>
		</li>
	);
});

type ChartEntry = {
	position: number;
	id: string;
	name: string;
	artistName: string;
	artworkUrl100: string;
	url: string;
	primaryGenreName?: string;
	averageRating: number | null;
	ratingCount: number;
	price: number;
	formattedPrice: string;
	bundleId?: string;
};

const ChartRow = memo(function ChartRow({
	app,
	country,
	onTrack,
	onAddCompetitor,
	isTracking,
	isAddingCompetitor,
	trackedAppId,
}: {
	app: ChartEntry;
	country: string;
	onTrack: () => void;
	onAddCompetitor: () => void;
	isTracking: boolean;
	isAddingCompetitor: boolean;
	trackedAppId?: string;
}) {
	return (
		<li className="group relative flex items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/40">
			<span className="w-6 shrink-0 text-center font-semibold text-muted-foreground text-sm tabular-nums">
				{app.position}
			</span>

			<Image
				src={app.artworkUrl100}
				alt=""
				width={44}
				height={44}
				className="h-11 w-11 shrink-0 rounded-xl object-cover"
				unoptimized
			/>

			<div className="min-w-0 flex-1">
				<p className="truncate font-semibold text-foreground text-sm leading-tight">
					{app.name}
				</p>
				<p className="truncate text-muted-foreground text-xs">
					{app.artistName}
				</p>
			</div>

			{app.primaryGenreName ? (
				<Badge
					variant="secondary"
					className="hidden shrink-0 text-xs md:inline-flex"
				>
					{app.primaryGenreName}
				</Badge>
			) : null}

			<div className="hidden shrink-0 flex-col items-end sm:flex">
				{app.averageRating !== null ? (
					<span className="flex items-center gap-1 text-xs">
						<Star
							className="h-3 w-3 fill-amber-400 text-amber-400"
							aria-hidden="true"
						/>
						<span className="font-medium tabular-nums">
							{app.averageRating.toFixed(1)}
						</span>
					</span>
				) : null}
				{app.ratingCount > 0 ? (
					<span className="text-[10px] text-muted-foreground tabular-nums">
						{app.ratingCount >= 1000
							? `${(app.ratingCount / 1000).toFixed(app.ratingCount >= 10000 ? 0 : 1)}k`
							: app.ratingCount}
					</span>
				) : null}
			</div>

			{app.price > 0 ? (
				<span className="hidden shrink-0 font-medium text-green-600 text-xs sm:block">
					{app.formattedPrice}
				</span>
			) : null}

			<div className="ml-2 flex shrink-0 items-center gap-1.5">
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="sm"
							variant="outline"
							className="h-8 gap-1.5 text-xs"
							asChild
						>
							<Link
								href={`/store/${app.id}?country=${country}`}
								aria-label={`See details for ${app.name}`}
							>
								<Info className="h-3 w-3" aria-hidden="true" />
								Details
							</Link>
						</Button>
					</TooltipTrigger>
					<TooltipContent>View full app details</TooltipContent>
				</Tooltip>

				{trackedAppId ? (
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								size="sm"
								variant="ghost"
								className="h-8 gap-1.5 text-xs"
								asChild
							>
								<Link
									href={`/apps/${trackedAppId}`}
									aria-label={`Open dashboard for ${app.name}`}
								>
									<LayoutGrid className="h-3 w-3" aria-hidden="true" />
									Dashboard
								</Link>
							</Button>
						</TooltipTrigger>
						<TooltipContent>Open app dashboard</TooltipContent>
					</Tooltip>
				) : (
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								size="sm"
								variant="ghost"
								className="h-8 gap-1.5 text-xs"
								onClick={onTrack}
								disabled={isTracking}
								aria-label={`Track ${app.name}`}
							>
								{isTracking ? (
									<span
										className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent"
										aria-hidden="true"
									/>
								) : (
									<Plus className="h-3 w-3" aria-hidden="true" />
								)}
								Track
							</Button>
						</TooltipTrigger>
						<TooltipContent>Start tracking this app</TooltipContent>
					</Tooltip>
				)}

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="sm"
							variant="ghost"
							className="h-8 gap-1.5 text-muted-foreground text-xs hover:text-foreground"
							onClick={onAddCompetitor}
							disabled={isAddingCompetitor}
							aria-label={`Add ${app.name} as competitor`}
						>
							{isAddingCompetitor ? (
								<span
									className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent"
									aria-hidden="true"
								/>
							) : (
								<Users className="h-3 w-3" aria-hidden="true" />
							)}
							Competitor
						</Button>
					</TooltipTrigger>
					<TooltipContent>Save as competitor</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<a
							href={app.url}
							target="_blank"
							rel="noopener noreferrer"
							className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
							aria-label={`Open ${app.name} in App Store`}
						>
							<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
						</a>
					</TooltipTrigger>
					<TooltipContent>Open in App Store</TooltipContent>
				</Tooltip>
			</div>
		</li>
	);
});

function activeFilterCount(f: ChartFiltersFormValues): number {
	return (
		(f.chartType !== DEFAULT_CHART_FILTERS.chartType ? 1 : 0) +
		(f.sortBy !== DEFAULT_CHART_FILTERS.sortBy ? 1 : 0) +
		(f.minRating !== DEFAULT_CHART_FILTERS.minRating ? 1 : 0) +
		(f.minReviews !== DEFAULT_CHART_FILTERS.minReviews ? 1 : 0)
	);
}

function applyFilters(
	entries: ChartEntry[],
	f: ChartFiltersFormValues,
): ChartEntry[] {
	const list = [...entries];

	if (f.minRating !== "any") {
		const threshold = Number.parseFloat(f.minRating);
		return list.filter(
			(e) => e.averageRating !== null && e.averageRating >= threshold,
		);
	}

	if (f.minReviews !== "any") {
		const threshold = Number.parseInt(f.minReviews, 10);
		return list.filter((e) => e.ratingCount >= threshold);
	}

	if (f.sortBy === "rating") {
		list.sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0));
	} else if (f.sortBy === "reviews") {
		list.sort((a, b) => b.ratingCount - a.ratingCount);
	}

	return list;
}

interface ChartFilterPanelProps {
	params: {
		chartType?: string | null;
		sortBy?: string | null;
		minRating?: string | null;
		minReviews?: string | null;
	};
	setParams: (partial: Partial<ChartFiltersFormValues & { chartsPage: number }>) => void;
}

/** Search form block: keyed by URL q so it remounts when q changes (SSR/nuqs as source of truth, no useEffect). */
function SearchFormBlock({
	initialQ,
	setParams,
	isSearching,
}: {
	initialQ: string;
	setParams: (partial: { q: string; resultsPage: number }) => void;
	isSearching: boolean;
}) {
	const searchForm = useForm<SearchFormValues>({
		resolver: zodResolver(searchFormSchema),
		defaultValues: { q: initialQ },
		mode: "onSubmit",
	});

	const onSearchSubmit = (data: SearchFormValues) => {
		void setParams({ q: data.q, resultsPage: 1 });
	};

	return (
		<Form {...searchForm}>
			<form
				onSubmit={searchForm.handleSubmit(onSearchSubmit)}
				className="relative flex w-full items-center rounded-xl border bg-transparent shadow-xs transition-shadow focus-within:ring-2 focus-within:ring-ring/40 dark:bg-input/30"
			>
				<Search
					className="ml-4 h-4 w-4 shrink-0 text-muted-foreground"
					aria-hidden="true"
				/>
				<FormField
					control={searchForm.control}
					name="q"
					render={({ field, fieldState }) => (
						<FormItem className="min-w-0 flex-1 space-y-1">
							<FormControl>
								<Input
									{...field}
									placeholder='Search App Store — e.g. "meditation app", "habit tracker"'
									className="border-0 bg-transparent py-6 pr-4 pl-3 text-base shadow-none focus-visible:ring-0 dark:bg-transparent"
									aria-invalid={fieldState.invalid}
								/>
							</FormControl>
							<FormMessage className="text-destructive text-sm" />
						</FormItem>
					)}
				/>
				<div className="pr-2">
					<Button
						type="submit"
						disabled={isSearching}
						aria-busy={isSearching}
						className="rounded-lg"
					>
						{isSearching ? (
							<span className="flex items-center gap-2">
								<span
									className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
									aria-hidden="true"
								/>
								<span>Searching</span>
							</span>
						) : (
							"Search"
						)}
					</Button>
				</div>
			</form>
		</Form>
	);
}

function ChartFilterPanel({ params, setParams }: ChartFilterPanelProps) {
	const filters = useMemo(
		() => chartFiltersFromParams(params),
		[params.chartType, params.sortBy, params.minRating, params.minReviews],
	);
	const count = activeFilterCount(filters);

	const updateFilter = <K extends keyof ChartFiltersFormValues>(
		key: K,
		value: ChartFiltersFormValues[K],
	) => {
		void setParams({ [key]: value, chartsPage: 1 });
	};

	return (
		<Popover>
			<PopoverTrigger asChild>
				<Button variant="outline" className="h-10 w-[180px] gap-2">
					<SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
					Filters
					{count > 0 && (
						<Badge className="flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px]">
							{count}
						</Badge>
					)}
				</Button>
			</PopoverTrigger>

			<PopoverContent align="end" className="w-[280px] p-0" sideOffset={6}>
				<div className="flex items-center justify-between border-b px-4 py-3">
					<span className="font-semibold text-sm">Filters</span>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						className="h-7 gap-1.5 text-muted-foreground text-xs"
						onClick={() => void setParams({ ...DEFAULT_CHART_FILTERS, chartsPage: 1 })}
						disabled={count === 0}
					>
						<RotateCcw className="h-3 w-3" />
						Reset
					</Button>
				</div>

				<div className="space-y-4 p-4">
					<div className="space-y-2">
						<p className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
							Chart Type
						</p>
						<div className="grid grid-cols-2 gap-1.5">
							{(["top-free", "top-paid"] as const).map((type) => (
								<button
									key={type}
									type="button"
									onClick={() => updateFilter("chartType", type)}
									className={cn(
										"rounded-lg border px-3 py-2 text-left font-medium text-xs transition-colors",
										filters.chartType === type
											? "border-primary bg-primary/10 text-primary"
											: "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground",
									)}
								>
									{type === "top-free" ? "Free" : "Paid"}
								</button>
							))}
						</div>
					</div>

					<Separator />

					<div className="space-y-2">
						<p className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
							Sort By
						</p>
						<Select
							value={filters.sortBy}
							onValueChange={(v) => updateFilter("sortBy", v as ChartFiltersFormValues["sortBy"])}
						>
							<SelectTrigger className="h-8 text-xs">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="position">Chart Position (default)</SelectItem>
								<SelectItem value="rating">Highest Rating</SelectItem>
								<SelectItem value="reviews">Most Reviews</SelectItem>
							</SelectContent>
						</Select>
					</div>

					<Separator />

					<div className="space-y-2">
						<p className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
							Min Rating
						</p>
						<Select
							value={filters.minRating}
							onValueChange={(v) => updateFilter("minRating", v as ChartFiltersFormValues["minRating"])}
						>
							<SelectTrigger className="h-8 text-xs">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="any">Any rating</SelectItem>
								<SelectItem value="3">3 and above</SelectItem>
								<SelectItem value="4">4 and above</SelectItem>
								<SelectItem value="4.5">4.5 and above</SelectItem>
							</SelectContent>
						</Select>
					</div>

					<div className="space-y-2">
						<p className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
							Min Reviews
						</p>
						<Select
							value={filters.minReviews}
							onValueChange={(v) => updateFilter("minReviews", v as ChartFiltersFormValues["minReviews"])}
						>
							<SelectTrigger className="h-8 text-xs">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="any">Any amount</SelectItem>
								<SelectItem value="100">100+ reviews</SelectItem>
								<SelectItem value="1000">1,000+ reviews</SelectItem>
								<SelectItem value="10000">10,000+ reviews</SelectItem>
							</SelectContent>
						</Select>
					</div>
				</div>

				{count > 0 && (
					<div className="flex flex-wrap gap-1.5 border-t px-4 py-3">
						{filters.chartType !== DEFAULT_CHART_FILTERS.chartType && (
							<button
								type="button"
								onClick={() => updateFilter("chartType", DEFAULT_CHART_FILTERS.chartType)}
								className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-medium text-[11px] text-primary"
							>
								{filters.chartType === "top-paid" ? "Paid" : "Free"}
								<X className="h-2.5 w-2.5" />
							</button>
						)}
						{filters.sortBy !== DEFAULT_CHART_FILTERS.sortBy && (
							<button
								type="button"
								onClick={() => updateFilter("sortBy", DEFAULT_CHART_FILTERS.sortBy)}
								className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-medium text-[11px] text-primary"
							>
								{filters.sortBy === "rating" ? "By rating" : "By reviews"}
								<X className="h-2.5 w-2.5" />
							</button>
						)}
						{filters.minRating !== DEFAULT_CHART_FILTERS.minRating && (
							<button
								type="button"
								onClick={() => updateFilter("minRating", DEFAULT_CHART_FILTERS.minRating)}
								className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-medium text-[11px] text-primary"
							>
								{filters.minRating}+
								<X className="h-2.5 w-2.5" />
							</button>
						)}
						{filters.minReviews !== DEFAULT_CHART_FILTERS.minReviews && (
							<button
								type="button"
								onClick={() => updateFilter("minReviews", DEFAULT_CHART_FILTERS.minReviews)}
								className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-medium text-[11px] text-primary"
							>
								{Number.parseInt(filters.minReviews, 10) >= 1000
									? `${Number.parseInt(filters.minReviews, 10) / 1000}k+`
									: `${filters.minReviews}+`}{" "}
								reviews
								<X className="h-2.5 w-2.5" />
							</button>
						)}
					</div>
				)}
			</PopoverContent>
		</Popover>
	);
}

export function AppSearchView() {
	const [params, setParams] = useQueryStates(searchPageParams);
	const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
	const [activeCompetitorId, setActiveCompetitorId] = useState<string | null>(
		null,
	);

	// Chart filters: derived from URL (nuqs) — single source of truth, SSR-safe.
	const filters = useMemo(
		() => chartFiltersFromParams(params),
		[params.chartType, params.sortBy, params.minRating, params.minReviews],
	);

	const searchResultsPage = params.resultsPage;
	const chartsPage = params.chartsPage;
	const announceId = useId();

	const apiCountry: CountryCode = (params.country ?? DEFAULT_COUNTRY) as CountryCode;
	const displayCountry = getCountry(apiCountry);

	const allApps = useAppsListAll({ staleTime: STALE.medium });
	const trackedAppIdMap = new Map(
		allApps.data?.map((a) => [a.appId, a.id]) ?? [],
	);
	const trackedAppIds = new Set(trackedAppIdMap.keys());

	const searchResults = useSearchApps(
		{ term: params.q, country: apiCountry, limit: 200 },
		{ enabled: params.q.length > 0, staleTime: STALE.long },
	);

	const topCharts = useTopCharts(
		{ country: apiCountry },
		{ staleTime: STALE.long },
	);

	const trackApp = useAppsCreate();
	const addCompetitor = useAddCompetitorFromSearch();

	const handleTrack = (app: AppSearchResult | ChartEntry, isChart = false) => {
		const appId = isChart
			? (app as ChartEntry).id
			: (app as AppSearchResult).appId;
		setActiveTrackId(appId);
		trackApp.mutate(
			{ appId, country: apiCountry },
			{
				onSuccess: () =>
					toast.success(
						`Tracking ${isChart ? (app as ChartEntry).name : (app as AppSearchResult).appName}`,
					),
				onError: (err) => toast.error(err.message),
				onSettled: () => setActiveTrackId(null),
			},
		);
	};

	const handleAddCompetitor = (
		app: AppSearchResult | ChartEntry,
		isChart = false,
	) => {
		const appId = isChart
			? (app as ChartEntry).id
			: (app as AppSearchResult).appId;
		const appName = isChart
			? (app as ChartEntry).name
			: (app as AppSearchResult).appName;
		const iconUrl = isChart
			? (app as ChartEntry).artworkUrl100
			: (app as AppSearchResult).iconUrl;
		const developerName = isChart
			? (app as ChartEntry).artistName
			: (app as AppSearchResult).developerName;
		const category = isChart
			? (app as ChartEntry).primaryGenreName
			: (app as AppSearchResult).category;
		const appStoreUrl = isChart
			? (app as ChartEntry).url
			: (app as AppSearchResult).appStoreUrl;

		setActiveCompetitorId(appId);
		addCompetitor.mutate(
			{
				appId,
				appName,
				appStoreUrl,
				iconUrl,
				developerName,
				category: category ?? undefined,
				country: apiCountry,
			},
			{
				onSuccess: () => toast.success(`${appName} added as competitor`),
				onError: (err) => toast.error(err.message),
				onSettled: () => setActiveCompetitorId(null),
			},
		);
	};

	const results = searchResults.data?.results ?? [];
	const totalResults = searchResults.data?.totalResults ?? 0;
	const totalPages = Math.ceil(results.length / RESULTS_PER_PAGE);
	const page = searchResultsPage ?? 1;
	const paged = results.slice(
		(page - 1) * RESULTS_PER_PAGE,
		page * RESULTS_PER_PAGE,
	);

	const rawChartEntries =
		filters.chartType === "top-free"
			? (topCharts.data?.topFree ?? [])
			: (topCharts.data?.topPaid ?? []);

	const filteredEntries = useMemo(
		() => applyFilters(rawChartEntries, filters),
		[rawChartEntries, filters],
	);

	const chartsTotalPages = Math.ceil(filteredEntries.length / CHARTS_PER_PAGE);
	const chartsCurrentPage = chartsPage ?? 1;
	const pagedCharts = filteredEntries.slice(
		(chartsCurrentPage - 1) * CHARTS_PER_PAGE,
		chartsCurrentPage * CHARTS_PER_PAGE,
	);

	return (
		<div className="space-y-6">
			<output
				id={announceId}
				aria-live="polite"
				aria-atomic="true"
				className="sr-only"
			>
				{searchResults.data &&
					`${searchResults.data.totalResults} results found for ${searchResults.data.term}`}
			</output>

			<div className="flex items-start justify-between gap-4">
				<div>
					<h1 className="font-bold text-2xl tracking-tight">
						App Store Search
					</h1>
					<p className="text-muted-foreground text-sm">
						Search apps to track or add as competitors
					</p>
				</div>
				<div className="flex shrink-0 items-center gap-2 pt-1">
					<CountrySelector />
					<ChartFilterPanel params={params} setParams={setParams} />
				</div>
			</div>

			<search aria-label="App Store search">
				<SearchFormBlock
					key={`search-q-${params.q ?? ""}`}
					initialQ={params.q ?? ""}
					setParams={setParams}
					isSearching={searchResults.isFetching}
				/>
			</search>

			{!params.q ? (
				<fieldset className="flex flex-wrap gap-2">
					<legend className="sr-only">Search suggestions</legend>
					{SEARCH_HINTS.map((hint) => (
						<button
							key={hint}
							type="button"
							onClick={() => void setParams({ q: hint, resultsPage: 1 })}
							className="rounded-full border bg-muted/40 px-3 py-1 text-muted-foreground text-xs transition-colors hover:bg-muted hover:text-foreground"
						>
							{hint}
						</button>
					))}
				</fieldset>
			) : null}

			{searchResults.isFetching && !searchResults.data ? (
				<div
					className="overflow-hidden rounded-xl border bg-background shadow-xs"
					aria-busy="true"
				>
					<div className="border-b bg-muted/20 px-4 py-3">
						<Skeleton className="h-4 w-40" />
						<Skeleton className="mt-1 h-3 w-24" />
					</div>
					{SKELETON_ROWS}
				</div>
			) : null}

			{searchResults.data && !searchResults.isFetching ? (
				<section aria-label={`Search results for ${params.q}`}>
					<div className="overflow-hidden rounded-xl border bg-background shadow-xs">
						<div className="flex items-center justify-between border-b bg-muted/20 px-4 py-3">
							<div>
								<p className="font-semibold text-sm">
									Results for{" "}
									<span className="text-foreground">
										&ldquo;{searchResults.data.term}&rdquo;
									</span>
								</p>
								<p className="text-muted-foreground text-xs">
									{totalResults} apps · {searchResults.data.country}
									{searchResults.data.cachedAt && (
										<span className="ml-2 rounded bg-muted px-1.5 py-0.5 font-medium text-[10px]">
											cached
										</span>
									)}
								</p>
							</div>
							<p className="hidden text-muted-foreground text-xs sm:block">
								Page {page} of {totalPages}
							</p>
						</div>

						{results.length === 0 ? (
							<div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
								<Search className="h-10 w-10 text-muted-foreground/40" />
								<p className="font-medium">No results found</p>
								<p className="text-muted-foreground text-sm">
									Try a different keyword or country.
								</p>
							</div>
						) : (
							<>
								<ul
									className="divide-y divide-border/60"
									aria-label="Search results"
								>
									{paged.map((app) => {
										const trackedId = trackedAppIds.has(app.appId)
											? app.appId
											: undefined;
										return (
											<AppRow
												key={app.appId}
												app={app}
												country={searchResults.data?.country ?? apiCountry}
												position={app.position}
												onTrack={() => handleTrack(app)}
												onAddCompetitor={() => handleAddCompetitor(app)}
												isTracking={activeTrackId === app.appId}
												isAddingCompetitor={activeCompetitorId === app.appId}
												trackedAppId={trackedId}
											/>
										);
									})}
								</ul>

								{totalPages > 1 && (
									<div className="flex items-center justify-between border-t px-4 py-3">
										<Button
											variant="outline"
											size="sm"
											onClick={() =>
												void setParams({
													resultsPage: Math.max(1, page - 1),
												})
											}
											disabled={page === 1}
										>
											<ChevronLeft className="h-4 w-4" />
											Prev
										</Button>
										<span
											className="text-muted-foreground text-xs"
											aria-live="polite"
										>
											{(page - 1) * RESULTS_PER_PAGE + 1}–
											{Math.min(page * RESULTS_PER_PAGE, results.length)} of{" "}
											{results.length}
										</span>
										<Button
											variant="outline"
											size="sm"
											onClick={() =>
												void setParams({
													resultsPage: Math.min(totalPages, page + 1),
												})
											}
											disabled={page === totalPages}
										>
											Next
											<ChevronRight className="h-4 w-4" />
										</Button>
									</div>
								)}
							</>
						)}
					</div>
				</section>
			) : null}

			{!params.q && !searchResults.data ? (
				<section aria-label="Top Charts">
					<div className="mb-4 flex items-center gap-2">
						<TrendingUp
							className="h-4 w-4 shrink-0 text-primary"
							aria-hidden="true"
						/>
						<h2 className="truncate font-semibold text-sm">
							Top {filters.chartType === "top-free" ? "Free" : "Paid"} ·{" "}
							{displayCountry?.flag} {displayCountry?.code}
						</h2>
						<span className="hidden text-muted-foreground text-xs sm:block">
							Updated daily
						</span>
					</div>

					<div className="overflow-hidden rounded-xl border bg-background shadow-xs">
						{topCharts.isLoading ? (
							<>
								<div className="flex items-center justify-between border-b bg-muted/20 px-4 py-2.5">
									<p className="font-medium text-muted-foreground text-xs">
										<TrendingUp
											className="mr-1 inline h-3 w-3"
											aria-hidden="true"
										/>
										<Skeleton className="inline-block h-3 w-16 align-middle" />
									</p>
								</div>
								{SKELETON_ROWS}
							</>
						) : filteredEntries.length === 0 ? (
							<div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
								<TrendingUp className="h-10 w-10 text-muted-foreground/40" />
								<p className="font-medium">No apps match these filters</p>
								<p className="text-muted-foreground text-sm">
									Try relaxing the rating or review count thresholds.
								</p>
							</div>
						) : (
							<>
								<div className="flex items-center justify-between border-b bg-muted/20 px-4 py-2.5">
									<p className="font-medium text-muted-foreground text-xs">
										<TrendingUp
											className="mr-1 inline h-3 w-3"
											aria-hidden="true"
										/>
										{filteredEntries.length} of {rawChartEntries.length} apps
										{filteredEntries.length < rawChartEntries.length ? (
											<span className="ml-1 text-primary">(filtered)</span>
										) : null}
									</p>
									{chartsTotalPages > 1 && (
										<p className="text-muted-foreground text-xs">
											Page {chartsCurrentPage} of {chartsTotalPages}
										</p>
									)}
								</div>

								<ul
									className="divide-y divide-border/60"
									aria-label={`${filters.chartType === "top-free" ? "Top Free" : "Top Paid"} apps`}
								>
									{pagedCharts.map((app) => {
										const trackedId = trackedAppIds.has(app.id)
											? app.id
											: undefined;
										return (
											<ChartRow
												key={app.id}
												app={app}
												country={apiCountry}
												onTrack={() => handleTrack(app, true)}
												onAddCompetitor={() => handleAddCompetitor(app, true)}
												isTracking={activeTrackId === app.id}
												isAddingCompetitor={activeCompetitorId === app.id}
												trackedAppId={trackedId}
											/>
										);
									})}
								</ul>

								{chartsTotalPages > 1 && (
									<div className="flex items-center justify-between border-t px-4 py-3">
										<Button
											variant="outline"
											size="sm"
											onClick={() =>
												void setParams({
													chartsPage: Math.max(1, chartsCurrentPage - 1),
												})
											}
											disabled={chartsCurrentPage === 1}
										>
											<ChevronLeft className="h-4 w-4" />
											Prev
										</Button>
										<span
											className="text-muted-foreground text-xs"
											aria-live="polite"
										>
											{(chartsCurrentPage - 1) * CHARTS_PER_PAGE + 1}–
											{Math.min(
												chartsCurrentPage * CHARTS_PER_PAGE,
												filteredEntries.length,
											)}{" "}
											of {filteredEntries.length}
										</span>
										<Button
											variant="outline"
											size="sm"
											onClick={() =>
												void setParams({
													chartsPage: Math.min(
														chartsTotalPages,
														chartsCurrentPage + 1,
													),
												})
											}
											disabled={chartsCurrentPage === chartsTotalPages}
										>
											Next
											<ChevronRight className="h-4 w-4" />
										</Button>
									</div>
								)}
							</>
						)}
					</div>
				</section>
			) : null}
		</div>
	);
}
