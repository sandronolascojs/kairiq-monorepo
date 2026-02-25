"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import {
	BarChart3,
	Calendar,
	Code,
	ExternalLink,
	Globe,
	HardDrive,
	Minus,
	Play,
	Plus,
	RefreshCw,
	Shield,
	Smartphone,
	Star,
	Trash2,
	TrendingDown,
	TrendingUp,
	Trophy,
} from "lucide-react";
import Image from "next/image";
import { useQueryState } from "nuqs";
import { useState } from "react";
import { useForm } from "react-hook-form";
import {
	CartesianGrid,
	Line,
	LineChart,
	Tooltip as RechartsTooltip,
	ReferenceLine,
	ResponsiveContainer,
	XAxis,
	YAxis,
} from "recharts";
import { toast } from "sonner";
import { z } from "zod";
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
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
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
import { getCountryFlag } from "@/config/constants";
import { STALE } from "@/lib/query-client";
import {
	useChartsHistory,
	useKeywordsCreate,
	useKeywordsDelete,
	useKeywordsListAllByApp,
	useKeywordsToggle,
	useRatingsHistory,
	useRatingsLatest,
	useRatingsScrapeNow,
	useTrackingRunForApp,
} from "@/features/app-detail/api";
import { useKeywordsListByApp } from "@/features/keywords/api";
import { useAppById, useAppsGetItunesDetail } from "@/features/my-apps/api";
import { CHART_TYPE_SLUG, type AppRouter, type inferRouterOutputs } from "@kairiq-monorepo/api";
import { appDetailPageParams } from "@/lib/search-params";

type KeywordListByAppItem = inferRouterOutputs<AppRouter>["keywords"]["listByApp"]["items"][number];
import { RankHistoryChart } from "./rank-history-chart";

// ─── Form schema ──────────────────────────────────────────────────────────────

const addKeywordSchema = z.object({
	keyword: z.string().min(1, "Enter a keyword").max(200),
	country: z.string().length(2),
});
type AddKeywordFormValues = z.infer<typeof addKeywordSchema>;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatBytes(bytes: string | undefined): string | null {
	if (!bytes) return null;
	const n = Number.parseInt(bytes, 10);
	if (isNaN(n)) return null;
	if (n >= 1_073_741_824) return `${(n / 1_073_741_824).toFixed(1)} GB`;
	if (n >= 1_048_576) return `${(n / 1_048_576).toFixed(0)} MB`;
	return `${(n / 1024).toFixed(0)} KB`;
}

// ─── Rich App Info Panel ──────────────────────────────────────────────────────

function AppInfoPanel({ appId, country }: { appId: string; country: string }) {
	const detail = useAppsGetItunesDetail({ appId, country }, {
		staleTime: STALE.long,
	});

	if (detail.isLoading) {
		return (
			<div className="space-y-3">
				{Array.from({ length: 4 }).map((_, i) => (
					<Skeleton key={i} className="h-4 w-full" />
				))}
			</div>
		);
	}

	if (!detail.data) {
		return (
			<p className="text-muted-foreground text-sm">
				Could not load app details.
			</p>
		);
	}

	const d = detail.data;
	const size = formatBytes(d.fileSizeBytes);

	return (
		<div className="space-y-5">
			{/* Metadata grid */}
			<div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
				{d.formattedPrice !== undefined && (
					<div className="space-y-1">
						<p className="font-medium text-muted-foreground text-xs">Price</p>
						<p className="font-semibold text-sm">{d.formattedPrice}</p>
					</div>
				)}
				{d.version && (
					<div className="space-y-1">
						<p className="font-medium text-muted-foreground text-xs">Version</p>
						<p className="font-semibold text-sm">{d.version}</p>
					</div>
				)}
				{size && (
					<div className="space-y-1">
						<p className="flex items-center gap-1 font-medium text-muted-foreground text-xs">
							<HardDrive className="h-3 w-3" aria-hidden="true" />
							Size
						</p>
						<p className="font-semibold text-sm">{size}</p>
					</div>
				)}
				{d.contentAdvisoryRating && (
					<div className="space-y-1">
						<p className="flex items-center gap-1 font-medium text-muted-foreground text-xs">
							<Shield className="h-3 w-3" aria-hidden="true" />
							Age Rating
						</p>
						<Badge variant="outline" className="text-xs">
							{d.contentAdvisoryRating}
						</Badge>
					</div>
				)}
				{d.minimumOsVersion && (
					<div className="space-y-1">
						<p className="flex items-center gap-1 font-medium text-muted-foreground text-xs">
							<Code className="h-3 w-3" aria-hidden="true" />
							Min iOS
						</p>
						<p className="font-semibold text-sm">iOS {d.minimumOsVersion}+</p>
					</div>
				)}
				{d.releaseDate && (
					<div className="space-y-1">
						<p className="flex items-center gap-1 font-medium text-muted-foreground text-xs">
							<Calendar className="h-3 w-3" aria-hidden="true" />
							Released
						</p>
						<p className="font-semibold text-sm">
							{format(new Date(d.releaseDate), "MMM d, yyyy")}
						</p>
					</div>
				)}
				{d.currentVersionReleaseDate && (
					<div className="space-y-1">
						<p className="flex items-center gap-1 font-medium text-muted-foreground text-xs">
							<RefreshCw className="h-3 w-3" aria-hidden="true" />
							Updated
						</p>
						<p className="font-semibold text-sm">
							{format(new Date(d.currentVersionReleaseDate), "MMM d, yyyy")}
						</p>
					</div>
				)}
				{d.ratingCount > 0 && (
					<div className="space-y-1">
						<p className="flex items-center gap-1 font-medium text-muted-foreground text-xs">
							<Star className="h-3 w-3" aria-hidden="true" />
							Ratings
						</p>
						<p className="font-semibold text-sm">
							{d.ratingCount.toLocaleString()}
						</p>
					</div>
				)}
				{d.sellerUrl && (
					<div className="space-y-1">
						<p className="flex items-center gap-1 font-medium text-muted-foreground text-xs">
							<Globe className="h-3 w-3" aria-hidden="true" />
							Website
						</p>
						<a
							href={d.sellerUrl}
							target="_blank"
							rel="noopener noreferrer"
							className="block max-w-[180px] truncate text-primary text-sm hover:underline"
							aria-label={`Developer website: ${d.sellerUrl}`}
						>
							{d.sellerUrl.replace(/^https?:\/\/(www\.)?/, "")}
						</a>
					</div>
				)}
			</div>

			{/* Languages */}
			{d.languageCodesISO2A && d.languageCodesISO2A.length > 0 && (
				<div className="space-y-2">
					<p className="font-medium text-muted-foreground text-xs">Languages</p>
					<div className="flex flex-wrap gap-1">
						{d.languageCodesISO2A.map((lang) => (
							<Badge
								key={lang}
								variant="secondary"
								className="px-1.5 py-0 text-[10px]"
							>
								{lang}
							</Badge>
						))}
					</div>
				</div>
			)}

			{/* What's New */}
			{d.releaseNotes && (
				<div className="space-y-2">
					<p className="font-medium text-muted-foreground text-xs">
						What&apos;s New in {d.version}
					</p>
					<p className="whitespace-pre-line text-foreground text-sm leading-relaxed">
						{d.releaseNotes}
					</p>
				</div>
			)}

			{/* Description */}
			{d.description && (
				<div className="space-y-2">
					<p className="font-medium text-muted-foreground text-xs">
						Description
					</p>
					<ExpandableText text={d.description} maxLines={6} />
				</div>
			)}
		</div>
	);
}

function ExpandableText({
	text,
	maxLines = 6,
}: {
	text: string;
	maxLines?: number;
}) {
	const [expanded, setExpanded] = useState(false);
	const lineClamp = expanded ? undefined : `line-clamp-${maxLines}`;
	return (
		<div>
			<p
				className={`whitespace-pre-line text-foreground text-sm leading-relaxed ${lineClamp ?? ""}`}
			>
				{text}
			</p>
			<button
				type="button"
				className="mt-1 text-primary text-xs hover:underline"
				onClick={() => setExpanded((e) => !e)}
				aria-expanded={expanded}
			>
				{expanded ? "Show less" : "Read more"}
			</button>
		</div>
	);
}

// ─── Rating trend chart ───────────────────────────────────────────────────────

function RatingTrendPanel({
	appId,
	country,
}: {
	appId: string;
	country: string;
}) {
	const history = useRatingsHistory({ appId, country }, {
		staleTime: STALE.medium,
	});

	const latest = useRatingsLatest({ appId, country }, { staleTime: STALE.medium });
	const scrape = useRatingsScrapeNow();

	const chartData = history.data
		? [...history.data].reverse().map((s) => ({
				date: format(new Date(s.checkedAt), "MM/dd"),
				rating: s.averageRating,
				reviews: s.ratingCount,
			}))
		: [];

	const stars = latest.data;

	const totalStarRatings = stars
		? (stars.stars1 ?? 0) +
			(stars.stars2 ?? 0) +
			(stars.stars3 ?? 0) +
			(stars.stars4 ?? 0) +
			(stars.stars5 ?? 0)
		: 0;

	return (
		<div className="space-y-6">
			{/* Header with scrape button */}
			<div className="flex items-center justify-between">
				<div>
					{latest.data?.averageRating && (
						<div className="flex items-center gap-2">
							<span className="font-bold text-4xl">
								{latest.data.averageRating.toFixed(1)}
							</span>
							<div>
								<div className="flex gap-0.5">
									{Array.from({ length: 5 }).map((_, i) => (
										<Star
											key={i}
											className={`h-4 w-4 ${i < Math.round(latest.data!.averageRating!) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}`}
											aria-hidden="true"
										/>
									))}
								</div>
								<p className="text-muted-foreground text-xs">
									{latest.data.ratingCount?.toLocaleString()} ratings
								</p>
							</div>
						</div>
					)}
				</div>
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="sm"
							variant="outline"
							onClick={() =>
								scrape.mutate(
									{ appId, country },
									{
										onSuccess: () =>
											toast.success("Ratings scraped successfully"),
										onError: (err) => toast.error(err.message),
									},
								)
							}
							disabled={scrape.isPending}
							aria-busy={scrape.isPending}
							aria-label="Refresh rating data from App Store"
						>
							{scrape.isPending ? (
								<span
									className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
									aria-hidden="true"
								/>
							) : (
								<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
							)}
							<span className="ml-1.5">Refresh</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent>
						Scrape latest rating + breakdown from App Store
					</TooltipContent>
				</Tooltip>
			</div>

			{/* Star breakdown */}
			{stars && totalStarRatings > 0 && (
				<div
					className="space-y-1.5"
					role="group"
					aria-label="Star rating breakdown"
				>
					{([5, 4, 3, 2, 1] as const).map((n) => {
						const count =
							(stars[`stars${n}` as keyof typeof stars] as number | null) ?? 0;
						const pct =
							totalStarRatings > 0 ? (count / totalStarRatings) * 100 : 0;
						return (
							<div key={n} className="flex items-center gap-2">
								<span
									className="w-4 text-right text-muted-foreground text-xs"
									aria-hidden="true"
								>
									{n}
								</span>
								<Star
									className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400"
									aria-hidden="true"
								/>
								<div
									className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
									role="meter"
									aria-valuenow={Math.round(pct)}
									aria-valuemin={0}
									aria-valuemax={100}
									aria-label={`${n} stars: ${Math.round(pct)}%`}
								>
									<div
										className="h-full rounded-full bg-amber-400 transition-all"
										style={{ width: `${pct}%` }}
									/>
								</div>
								<span className="w-8 text-right text-muted-foreground text-xs">
									{Math.round(pct)}%
								</span>
							</div>
						);
					})}
				</div>
			)}

			{/* Rating trend chart */}
			{chartData.length > 1 ? (
				<div>
					<p className="mb-2 font-medium text-muted-foreground text-xs">
						Rating over time
					</p>
					<ResponsiveContainer width="100%" height={160}>
						<LineChart data={chartData}>
							<CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
							<XAxis dataKey="date" tick={{ fontSize: 11 }} />
							<YAxis domain={[0, 5]} tick={{ fontSize: 11 }} />
							<RechartsTooltip
								content={({ active, payload }) => {
									if (!active || !payload?.length) return null;
									const d = payload[0].payload;
									return (
										<div className="rounded-md border bg-background px-3 py-2 shadow-sm">
											<p className="font-medium text-sm">{d.date}</p>
											<p className="text-muted-foreground text-sm">
												{d.rating ? `★ ${d.rating.toFixed(2)}` : "No data"}
											</p>
										</div>
									);
								}}
							/>
							<Line
								type="monotone"
								dataKey="rating"
								stroke="hsl(var(--primary))"
								strokeWidth={2}
								dot={{ r: 3 }}
							/>
						</LineChart>
					</ResponsiveContainer>
				</div>
			) : (
				<div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
					<BarChart3
						className="h-8 w-8 text-muted-foreground/40"
						aria-hidden="true"
					/>
					<p className="text-muted-foreground text-sm">
						{chartData.length === 0
							? "No rating history yet. Click Refresh to collect today's data."
							: "Collect more data points to see trends."}
					</p>
				</div>
			)}
		</div>
	);
}

// ─── Chart position panel ─────────────────────────────────────────────────────

function ChartPositionPanel({
	appId,
	country,
}: {
	appId: string;
	country: string;
}) {
	const freeHistory = useChartsHistory(
		{ appId, country, chartType: CHART_TYPE_SLUG.TOP_FREE, limit: 30 },
		{ staleTime: STALE.medium },
	);
	const paidHistory = useChartsHistory(
		{ appId, country, chartType: CHART_TYPE_SLUG.TOP_PAID, limit: 30 },
		{ staleTime: STALE.medium },
	);

	const latestFree = freeHistory.data?.[0];
	const latestPaid = paidHistory.data?.[0];

	const freeData = freeHistory.data
		? [...freeHistory.data].reverse().map((s) => ({
				date: format(new Date(s.checkedAt), "MM/dd"),
				position: s.position,
			}))
		: [];

	const paidData = paidHistory.data
		? [...paidHistory.data].reverse().map((s) => ({
				date: format(new Date(s.checkedAt), "MM/dd"),
				position: s.position,
			}))
		: [];

	const hasData =
		freeData.some((d) => d.position !== null) ||
		paidData.some((d) => d.position !== null);

	return (
		<div className="space-y-6">
			{/* Current positions */}
			<div className="grid grid-cols-2 gap-4">
				<Card className="border-dashed">
					<CardContent className="pt-4 pb-4 text-center">
						<p className="mb-1 text-muted-foreground text-xs">🆓 Top Free</p>
						<p className="font-bold text-3xl">
							{latestFree?.position ? `#${latestFree.position}` : "—"}
						</p>
						<p className="mt-1 text-muted-foreground text-xs">
							{latestFree
								? `as of ${format(new Date(latestFree.checkedAt), "MMM d")}`
								: "Not in chart"}
						</p>
					</CardContent>
				</Card>
				<Card className="border-dashed">
					<CardContent className="pt-4 pb-4 text-center">
						<p className="mb-1 text-muted-foreground text-xs">💰 Top Paid</p>
						<p className="font-bold text-3xl">
							{latestPaid?.position ? `#${latestPaid.position}` : "—"}
						</p>
						<p className="mt-1 text-muted-foreground text-xs">
							{latestPaid
								? `as of ${format(new Date(latestPaid.checkedAt), "MMM d")}`
								: "Not in chart"}
						</p>
					</CardContent>
				</Card>
			</div>

			{/* Trend chart */}
			{hasData ? (
				<div>
					<p className="mb-2 font-medium text-muted-foreground text-xs">
						Chart position over time (lower = better)
					</p>
					<ResponsiveContainer width="100%" height={180}>
						<LineChart>
							<CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
							<XAxis dataKey="date" tick={{ fontSize: 11 }} />
							<YAxis reversed domain={[1, 100]} tick={{ fontSize: 11 }} />
							<RechartsTooltip
								content={({ active, payload }) => {
									if (!active || !payload?.length) return null;
									return (
										<div className="space-y-1 rounded-md border bg-background px-3 py-2 shadow-sm">
											<p className="font-medium text-sm">
												{payload[0]?.payload?.date}
											</p>
											{payload.map((p) => (
												<p
													key={p.name}
													className="text-muted-foreground text-sm"
												>
													{p.name}:{" "}
													{p.value !== null ? `#${p.value}` : "Not in chart"}
												</p>
											))}
										</div>
									);
								}}
							/>
							<Line
								data={freeData}
								type="monotone"
								dataKey="position"
								name="Top Free"
								stroke="hsl(var(--primary))"
								strokeWidth={2}
								dot={{ r: 3 }}
								connectNulls={false}
							/>
							<Line
								data={paidData}
								type="monotone"
								dataKey="position"
								name="Top Paid"
								stroke="hsl(var(--secondary-foreground))"
								strokeWidth={2}
								dot={{ r: 3 }}
								connectNulls={false}
								strokeDasharray="5 5"
							/>
							<ReferenceLine
								y={10}
								stroke="hsl(var(--muted-foreground))"
								strokeDasharray="3 3"
								label={{ value: "Top 10", position: "right", fontSize: 10 }}
							/>
						</LineChart>
					</ResponsiveContainer>
				</div>
			) : (
				<div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
					<Trophy
						className="h-8 w-8 text-muted-foreground/40"
						aria-hidden="true"
					/>
					<p className="text-muted-foreground text-sm">
						No chart history yet. Chart positions are snapshotted daily by the
						background job.
					</p>
				</div>
			)}
		</div>
	);
}

// ─── Rank change badge ────────────────────────────────────────────────────────

function RankChangeBadge({
	current,
	previous,
}: {
	current: number | null;
	previous: number | null;
}) {
	if (current === null && previous === null)
		return <span className="text-muted-foreground">—</span>;
	if (current === null)
		return (
			<Badge variant="outline" className="text-orange-600">
				Lost
			</Badge>
		);
	if (previous === null) return <Badge className="bg-blue-600">New</Badge>;
	const delta = previous - current;
	if (delta > 0)
		return (
			<Badge variant="default" className="gap-1 bg-green-600">
				<TrendingUp className="h-3 w-3" aria-hidden="true" /> +{delta}
			</Badge>
		);
	if (delta < 0)
		return (
			<Badge variant="destructive" className="gap-1">
				<TrendingDown className="h-3 w-3" aria-hidden="true" /> {delta}
			</Badge>
		);
	return (
		<Badge variant="secondary" className="gap-1">
			<Minus className="h-3 w-3" aria-hidden="true" /> 0
		</Badge>
	);
}

// ─── Main AppDetailClient ─────────────────────────────────────────────────────

export function AppDetailClient({ appId }: { appId: string }) {
	const [tab, setTab] = useQueryState("tab", appDetailPageParams.tab);
	const [page, setPage] = useQueryState("page", appDetailPageParams.page);

	const app = useAppById({ id: appId }, { staleTime: STALE.medium });
	const keywords = useKeywordsListByApp({
		trackedAppId: appId,
		page: page ?? 1,
	});
	const allKeywords = useKeywordsListAllByApp({ trackedAppId: appId });

	const form = useForm<AddKeywordFormValues>({
		resolver: zodResolver(addKeywordSchema),
		defaultValues: { keyword: "", country: "US" },
	});

	const addKeyword = useKeywordsCreate();
	const toggleKeyword = useKeywordsToggle();
	const deleteKeyword = useKeywordsDelete();
	const runTracking = useTrackingRunForApp();

	const onAddKeyword = (values: AddKeywordFormValues) => {
		addKeyword.mutate(
			{
				trackedAppId: appId,
				keyword: values.keyword,
				country: values.country,
			},
			{
				onSuccess: () => {
					form.reset();
					toast.success("Keyword added");
				},
				onError: (err) => toast.error(err.message),
			},
		);
	};

	// ── Loading state ────────────────────────────────────────────────────────
	if (app.isLoading) {
		return (
			<div
				className="space-y-4"
				aria-busy="true"
				aria-label="Loading app details"
			>
				<Card>
					<CardHeader>
						<div className="flex items-start gap-4">
							<Skeleton className="h-16 w-16 shrink-0 rounded-xl" />
							<div className="flex-1 space-y-2 pt-1">
								<Skeleton className="h-5 w-48" />
								<Skeleton className="h-4 w-32" />
							</div>
						</div>
					</CardHeader>
				</Card>
				<Skeleton className="h-10 w-64" />
				<Skeleton className="h-64 w-full" />
			</div>
		);
	}

	if (!app.data) {
		return (
			<div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
				<Smartphone
					className="h-14 w-14 text-muted-foreground"
					aria-hidden="true"
				/>
				<p className="font-semibold text-lg">App not found</p>
				<p className="text-muted-foreground text-sm">
					This app may have been archived or does not exist.
				</p>
				<Button variant="outline" asChild>
					<a href="/apps">Back to My Apps</a>
				</Button>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			{/* App Header */}
			<Card>
				<CardHeader>
					<div className="flex items-start gap-4">
						<Image
							src={app.data.iconUrl}
							alt=""
							width={64}
							height={64}
							className="shrink-0 rounded-xl"
							unoptimized
						/>
						<div className="min-w-0 flex-1">
							<CardTitle className="text-xl">{app.data.appName}</CardTitle>
							<CardDescription>{app.data.developerName}</CardDescription>
							<div className="mt-2 flex flex-wrap items-center gap-2">
								{app.data.category && (
									<Badge variant="secondary">{app.data.category}</Badge>
								)}
								<span className="text-muted-foreground text-sm">
									{getCountryFlag(app.data.defaultCountry)}{" "}
									{app.data.defaultCountry}
								</span>
								<span className="font-mono text-muted-foreground text-xs">
									ID: {app.data.appId}
								</span>
							</div>
						</div>
						<div className="flex shrink-0 gap-2">
							<Button
								variant="outline"
								size="sm"
								onClick={() =>
								runTracking.mutate(
									{ trackedAppId: appId },
									{
										onSuccess: (data) =>
											toast.success(
												`Tracking complete: ${data.filter((r) => r.success).length} keywords checked`,
											),
										onError: (err) => toast.error(err.message),
									},
								)
							}
								disabled={runTracking.isPending}
								aria-busy={runTracking.isPending}
							>
								<Play className="mr-1 h-3 w-3" aria-hidden="true" />
								{runTracking.isPending ? "Running…" : "Run Tracking"}
							</Button>
							<Tooltip>
								<TooltipTrigger asChild>
									<Button variant="ghost" size="sm" asChild>
										<a
											href={app.data.appStoreUrl}
											target="_blank"
											rel="noopener noreferrer"
											aria-label={`Open ${app.data.appName} in App Store`}
										>
											<ExternalLink className="h-4 w-4" aria-hidden="true" />
										</a>
									</Button>
								</TooltipTrigger>
								<TooltipContent>Open in App Store</TooltipContent>
							</Tooltip>
						</div>
					</div>
				</CardHeader>
			</Card>

			{/* Main Tabs */}
			<Tabs value={tab} onValueChange={setTab}>
				<TabsList aria-label="App detail sections">
					<TabsTrigger value="keywords">Keywords</TabsTrigger>
					<TabsTrigger value="history">Rank History</TabsTrigger>
					<TabsTrigger value="ratings">Ratings</TabsTrigger>
					<TabsTrigger value="charts">Charts</TabsTrigger>
					<TabsTrigger value="info">App Info</TabsTrigger>
				</TabsList>

				{/* ── Keywords tab ───────────────────────────────────────────────── */}
				<TabsContent value="keywords" className="space-y-4">
					<Card>
						<CardHeader>
							<CardTitle className="text-base">Add Keyword</CardTitle>
						</CardHeader>
						<CardContent>
							<Form {...form}>
								<form
									onSubmit={form.handleSubmit(onAddKeyword)}
									className="flex gap-3"
									aria-label="Add keyword form"
								>
									<FormField
										control={form.control}
										name="keyword"
										render={({ field }) => (
											<FormItem className="flex-1">
												<FormControl>
													<Input
														placeholder='e.g. "habit tracker"'
														aria-label="Keyword"
														{...field}
													/>
												</FormControl>
												<FormMessage />
											</FormItem>
										)}
									/>
									<Button
										type="submit"
										disabled={addKeyword.isPending}
										aria-busy={addKeyword.isPending}
									>
										<Plus className="mr-1 h-4 w-4" aria-hidden="true" />
										{addKeyword.isPending ? "Adding…" : "Add"}
									</Button>
								</form>
							</Form>
						</CardContent>
					</Card>

					<Card>
						<CardContent className="pt-6">
							{keywords.isLoading ? (
								<div aria-busy="true" aria-label="Loading keywords">
									<Table>
										<TableHeader>
											<TableRow>
												<TableHead>Keyword</TableHead>
												<TableHead>Country</TableHead>
												<TableHead className="text-right">Rank</TableHead>
												<TableHead className="text-right">Prev</TableHead>
												<TableHead>Change</TableHead>
												<TableHead className="text-center">Active</TableHead>
												<TableHead className="w-12" />
											</TableRow>
										</TableHeader>
										<TableBody>
											{Array.from({ length: 4 }).map((_, i) => (
												<TableRow key={i}>
													{Array.from({ length: 7 }).map((__, j) => (
														<TableCell key={j}>
															<Skeleton className="h-4 w-full" />
														</TableCell>
													))}
												</TableRow>
											))}
										</TableBody>
									</Table>
								</div>
							) : keywords.data && keywords.data.items.length > 0 ? (
								<Table aria-label={`Keywords tracked for ${app.data.appName}`}>
									<TableHeader>
										<TableRow>
											<TableHead>Keyword</TableHead>
											<TableHead>Country</TableHead>
											<TableHead className="text-right">Rank</TableHead>
											<TableHead className="text-right">Prev</TableHead>
											<TableHead>Change</TableHead>
											<TableHead className="text-center">Active</TableHead>
											<TableHead className="w-12" />
										</TableRow>
									</TableHeader>
									<TableBody>
										{keywords.data.items.map((kw: KeywordListByAppItem) => {
											const latest = kw.snapshots[0];
											const prev = kw.snapshots[1];
											return (
												<TableRow key={kw.id}>
													<TableCell className="font-medium">
														{kw.keyword}
													</TableCell>
													<TableCell>
														{getCountryFlag(kw.country)} {kw.country}
													</TableCell>
													<TableCell className="text-right font-mono">
														{latest?.rankPosition ?? "—"}
													</TableCell>
													<TableCell className="text-right font-mono text-muted-foreground">
														{prev?.rankPosition ?? latest?.previousRank ?? "—"}
													</TableCell>
													<TableCell>
														<RankChangeBadge
															current={latest?.rankPosition ?? null}
															previous={
																prev?.rankPosition ??
																latest?.previousRank ??
																null
															}
														/>
													</TableCell>
													<TableCell className="text-center">
														<Switch
															checked={kw.isActive}
															onCheckedChange={(checked: boolean) =>
																toggleKeyword.mutate({
																	id: kw.id,
																	isActive: checked,
																})
															}
															aria-label={`${kw.isActive ? "Pause" : "Activate"} tracking for ${kw.keyword}`}
														/>
													</TableCell>
													<TableCell>
														<Tooltip>
															<TooltipTrigger asChild>
																<Button
																	variant="ghost"
																	size="sm"
																	onClick={() =>
																		deleteKeyword.mutate(
																			{ id: kw.id },
																			{
																				onSuccess: () =>
																					toast.success("Keyword removed"),
																			},
																		)
																	}
																	aria-label={`Delete keyword ${kw.keyword}`}
																>
																	<Trash2
																		className="h-4 w-4 text-destructive"
																		aria-hidden="true"
																	/>
																</Button>
															</TooltipTrigger>
															<TooltipContent>Delete keyword</TooltipContent>
														</Tooltip>
													</TableCell>
												</TableRow>
											);
										})}
									</TableBody>
								</Table>
							) : (
								<div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
									<p className="font-medium">No keywords tracked</p>
									<p className="text-muted-foreground text-sm">
										Add keywords above to start tracking rankings.
									</p>
								</div>
							)}
						</CardContent>
					</Card>

					{keywords.data && keywords.data.totalPages > 1 ? (
						<DataPagination
							page={keywords.data.page}
							totalPages={keywords.data.totalPages}
							onPageChange={(p) => setPage(p)}
						/>
					) : null}
				</TabsContent>

				{/* ── Rank History tab ────────────────────────────────────────────── */}
				<TabsContent value="history" className="space-y-4">
					{allKeywords.data && allKeywords.data.length > 0 ? (
						allKeywords.data.map((kw) => (
							<RankHistoryChart
								key={kw.id}
								trackedKeywordId={kw.id}
								keyword={kw.keyword}
								country={kw.country}
							/>
						))
					) : (
						<Card>
							<CardContent className="py-12 text-center">
								<p className="text-muted-foreground">
									No keywords to show history for.
								</p>
							</CardContent>
						</Card>
					)}
				</TabsContent>

				{/* ── Ratings tab ─────────────────────────────────────────────────── */}
				<TabsContent value="ratings">
					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2 text-base">
								<Star className="h-4 w-4 text-amber-400" aria-hidden="true" />
								Rating Analysis
							</CardTitle>
							<CardDescription>
								Star breakdown + rating trend over time
							</CardDescription>
						</CardHeader>
						<CardContent>
							<RatingTrendPanel
								appId={app.data.appId}
								country={app.data.defaultCountry}
							/>
						</CardContent>
					</Card>
				</TabsContent>

				{/* ── Charts tab ──────────────────────────────────────────────────── */}
				<TabsContent value="charts">
					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2 text-base">
								<Trophy className="h-4 w-4 text-primary" aria-hidden="true" />
								App Store Chart Position
							</CardTitle>
							<CardDescription>
								Top Free and Top Paid chart rankings over time
							</CardDescription>
						</CardHeader>
						<CardContent>
							<ChartPositionPanel
								appId={app.data.appId}
								country={app.data.defaultCountry}
							/>
						</CardContent>
					</Card>
				</TabsContent>

				{/* ── App Info tab ─────────────────────────────────────────────────── */}
				<TabsContent value="info">
					<Card>
						<CardHeader>
							<CardTitle className="text-base">App Store Details</CardTitle>
							<CardDescription>Full metadata from iTunes API</CardDescription>
						</CardHeader>
						<CardContent>
							<AppInfoPanel
								appId={app.data.appId}
								country={app.data.defaultCountry}
							/>
						</CardContent>
					</Card>
				</TabsContent>
			</Tabs>
		</div>
	);
}
