"use client";

import { format } from "date-fns";
import {
	AlertTriangle,
	ArrowLeft,
	Calendar,
	Code,
	DollarSign,
	ExternalLink,
	Gamepad2,
	Globe,
	HardDrive,
	Layers,
	LayoutGrid,
	Package,
	Plus,
	RefreshCw,
	Shield,
	Smartphone,
	Star,
	Tag,
	Users,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAddCompetitorFromSearch } from "@/features/apps/api";
import { useAppsCreate, useAppsGetItunesDetail, useAppsListAll } from "@/features/my-apps/api";
import { STALE } from "@/lib/query-client";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatBytes(bytes: string | undefined): string | null {
	if (!bytes) return null;
	const n = Number.parseInt(bytes, 10);
	if (isNaN(n)) return null;
	if (n >= 1_073_741_824) return `${(n / 1_073_741_824).toFixed(1)} GB`;
	if (n >= 1_048_576) return `${(n / 1_048_576).toFixed(0)} MB`;
	return `${(n / 1024).toFixed(0)} KB`;
}

function MetaItem({
	icon: Icon,
	label,
	value,
}: {
	icon: React.ElementType;
	label: string;
	value: React.ReactNode;
}) {
	return (
		<div className="space-y-0.5">
			<p className="flex items-center gap-1 font-medium text-[11px] text-muted-foreground uppercase tracking-wide">
				<Icon className="h-3 w-3" aria-hidden="true" />
				{label}
			</p>
			<div className="font-semibold text-sm">{value}</div>
		</div>
	);
}

function ExpandableText({
	text,
	maxLines = 8,
}: {
	text: string;
	maxLines?: number;
}) {
	const [expanded, setExpanded] = useState(false);
	return (
		<div>
			<p
				className={`whitespace-pre-line text-foreground text-sm leading-relaxed ${expanded ? "" : `line-clamp-${maxLines}`}`}
			>
				{text}
			</p>
			<button
				type="button"
				className="mt-1.5 font-medium text-primary text-xs hover:underline"
				onClick={() => setExpanded((e) => !e)}
				aria-expanded={expanded}
			>
				{expanded ? "Show less" : "Read more"}
			</button>
		</div>
	);
}

// ─── Main Client ──────────────────────────────────────────────────────────────

export function StoreDetailClient({
	appId,
	country,
}: {
	appId: string;
	country: string;
}) {
	const router = useRouter();

	const detail = useAppsGetItunesDetail({ appId, country }, { staleTime: STALE.long });
	const allApps = useAppsListAll({ staleTime: STALE.medium });
	const trackedApp = allApps.data?.find((a) => a.appId === appId);

	const trackApp = useAppsCreate();
	const addCompetitor = useAddCompetitorFromSearch();

	const d = detail.data;

	// ── Loading ────────────────────────────────────────────────────────────────
	if (detail.isLoading) {
		return (
			<div
				className="mx-auto max-w-3xl space-y-8 py-6"
				aria-busy="true"
				aria-label="Loading app details"
			>
				<Skeleton className="h-6 w-24" />
				<div className="flex items-start gap-5">
					<Skeleton className="h-24 w-24 shrink-0 rounded-2xl" />
					<div className="flex-1 space-y-3 pt-1">
						<Skeleton className="h-7 w-56" />
						<Skeleton className="h-4 w-36" />
						<div className="flex gap-2">
							<Skeleton className="h-9 w-28 rounded-lg" />
							<Skeleton className="h-9 w-28 rounded-lg" />
						</div>
					</div>
				</div>
				<div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
					{Array.from({ length: 6 }).map((_, i) => (
						<Skeleton key={i} className="h-12 rounded-lg" />
					))}
				</div>
				{Array.from({ length: 4 }).map((_, i) => (
					<Skeleton key={i} className="h-4 w-full" />
				))}
			</div>
		);
	}

	// ── Not found ──────────────────────────────────────────────────────────────
	if (!d) {
		return (
			<div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
				<Smartphone
					className="h-14 w-14 text-muted-foreground"
					aria-hidden="true"
				/>
				<p className="font-semibold text-lg">App not found</p>
				<p className="text-muted-foreground text-sm">
					Could not load details for app ID{" "}
					<code className="font-mono">{appId}</code>.
				</p>
				<Button variant="outline" onClick={() => router.back()}>
					<ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
					Go back
				</Button>
			</div>
		);
	}

	const size = formatBytes(d.fileSizeBytes);

	return (
		<div className="mx-auto max-w-3xl space-y-10 py-6">
			{/* Back link */}
			<button
				type="button"
				onClick={() => router.back()}
				className="inline-flex items-center gap-1.5 text-muted-foreground text-sm transition-colors hover:text-foreground"
				aria-label="Go back"
			>
				<ArrowLeft className="h-4 w-4" aria-hidden="true" />
				Back
			</button>

			{/* App header */}
			<div className="flex flex-col gap-6 sm:flex-row sm:items-start">
				<Image
					src={d.iconUrl}
					alt=""
					width={96}
					height={96}
					className="h-24 w-24 shrink-0 rounded-2xl shadow-md"
					unoptimized
				/>
				<div className="min-w-0 flex-1 space-y-3">
					<div>
						<h1 className="font-bold text-2xl leading-tight">{d.appName}</h1>
						<p className="mt-0.5 text-muted-foreground text-sm">
							{d.developerName}
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-2">
						{d.category && <Badge variant="secondary">{d.category}</Badge>}
						{/* Extra genres beyond primary */}
						{d.genres &&
							d.genres
								.filter((g) => g !== d.category)
								.map((g) => (
									<Badge key={g} variant="outline" className="text-xs">
										{g}
									</Badge>
								))}
						{d.isGameCenterEnabled && (
							<Badge variant="outline" className="gap-1 text-xs">
								<Gamepad2 className="h-3 w-3" aria-hidden="true" />
								Game Center
							</Badge>
						)}
						{d.averageRating !== null && (
							<span className="flex items-center gap-1 text-muted-foreground text-sm">
								<Star
									className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
									aria-hidden="true"
								/>
								<span className="font-semibold text-foreground">
									{d.averageRating.toFixed(1)}
								</span>
								{d.ratingCount > 0 && (
									<span className="text-xs">
										({d.ratingCount.toLocaleString()} ratings)
									</span>
								)}
							</span>
						)}
						{/* Current version rating if different from all-time */}
						{d.currentVersionRating !== null &&
							d.currentVersionRating !== undefined &&
							d.currentVersionRating !== d.averageRating && (
								<span className="flex items-center gap-1 rounded-full border px-2 py-0.5 text-muted-foreground text-xs">
									<Star
										className="h-3 w-3 fill-amber-300 text-amber-300"
										aria-hidden="true"
									/>
									{d.currentVersionRating.toFixed(1)} this version
									{d.currentVersionRatingCount &&
										` (${d.currentVersionRatingCount.toLocaleString()})`}
								</span>
							)}
						{d.formattedPrice !== undefined && (
							<Badge variant="outline" className="gap-1">
								<DollarSign className="h-3 w-3" aria-hidden="true" />
								{d.formattedPrice || "Free"}
							</Badge>
						)}
					</div>

					{/* CTA row */}
					<div className="flex flex-wrap gap-2">
						{trackedApp ? (
							<Button size="sm" asChild>
								<Link href={`/apps/${trackedApp.id}`}>
									<LayoutGrid
										className="mr-1.5 h-3.5 w-3.5"
										aria-hidden="true"
									/>
									Open Dashboard
								</Link>
							</Button>
						) : (
							<Button
								size="sm"
								onClick={() =>
									trackApp.mutate(
										{ appId, country },
										{
											onSuccess: (data) => {
												toast.success(`Now tracking ${detail.data?.appName ?? "app"}`);
												router.push(`/apps/${data.id}`);
											},
											onError: (err) => toast.error(err.message),
										},
									)
								}
								disabled={trackApp.isPending}
								aria-busy={trackApp.isPending}
							>
								{trackApp.isPending ? (
									<span
										className="mr-1.5 h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
										aria-hidden="true"
									/>
								) : (
									<Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
								)}
								{trackApp.isPending ? "Adding…" : "Track This App"}
							</Button>
						)}

						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									size="sm"
									variant="outline"
									onClick={() =>
										addCompetitor.mutate(
											{
												appId,
												appName: d.appName,
												appStoreUrl: d.appStoreUrl,
												iconUrl: d.iconUrl,
												developerName: d.developerName,
												category: d.category ?? undefined,
												country,
											},
											{
												onSuccess: () => toast.success("Added as competitor"),
												onError: (err) => toast.error(err.message),
											},
										)
									}
									disabled={addCompetitor.isPending}
									aria-busy={addCompetitor.isPending}
								>
									<Users className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
									Add as Competitor
								</Button>
							</TooltipTrigger>
							<TooltipContent>Save to your competitors list</TooltipContent>
						</Tooltip>

						<Tooltip>
							<TooltipTrigger asChild>
								<Button size="sm" variant="ghost" asChild>
									<a
										href={d.appStoreUrl}
										target="_blank"
										rel="noopener noreferrer"
										aria-label={`Open ${d.appName} in App Store`}
									>
										<ExternalLink
											className="mr-1.5 h-3.5 w-3.5"
											aria-hidden="true"
										/>
										App Store
									</a>
								</Button>
							</TooltipTrigger>
							<TooltipContent>Open in the App Store</TooltipContent>
						</Tooltip>
					</div>
				</div>
			</div>

			<Separator />

			{/* Metadata grid */}
			<section aria-label="App metadata">
				<h2 className="mb-4 font-semibold text-muted-foreground text-sm uppercase tracking-wide">
					Details
				</h2>
				<div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
					{d.version && (
						<MetaItem icon={Code} label="Version" value={d.version} />
					)}
					{size && <MetaItem icon={HardDrive} label="Size" value={size} />}
					{d.contentAdvisoryRating && (
						<MetaItem
							icon={Shield}
							label="Age Rating"
							value={d.contentAdvisoryRating}
						/>
					)}
					{d.minimumOsVersion && (
						<MetaItem
							icon={Code}
							label="Requires"
							value={`iOS ${d.minimumOsVersion}+`}
						/>
					)}
					{d.releaseDate && (
						<MetaItem
							icon={Calendar}
							label="Released"
							value={format(new Date(d.releaseDate), "MMM d, yyyy")}
						/>
					)}
					{d.currentVersionReleaseDate && (
						<MetaItem
							icon={RefreshCw}
							label="Updated"
							value={format(
								new Date(d.currentVersionReleaseDate),
								"MMM d, yyyy",
							)}
						/>
					)}
					{d.ratingCount > 0 && (
						<MetaItem
							icon={Star}
							label="Ratings"
							value={d.ratingCount.toLocaleString()}
						/>
					)}
					{d.sellerName && d.sellerName !== d.developerName && (
						<MetaItem icon={Package} label="Seller" value={d.sellerName} />
					)}
					{(d as any).currency && (
						<MetaItem
							icon={DollarSign}
							label="Currency"
							value={(d as any).currency}
						/>
					)}
					{d.features && d.features.includes("iosUniversal") && (
						<MetaItem
							icon={Layers}
							label="Compatibility"
							value="iPhone + iPad"
						/>
					)}
					{d.sellerUrl && (
						<div className="col-span-2 space-y-0.5">
							<p className="flex items-center gap-1 font-medium text-[11px] text-muted-foreground uppercase tracking-wide">
								<Globe className="h-3 w-3" aria-hidden="true" />
								Website
							</p>
							<a
								href={d.sellerUrl}
								target="_blank"
								rel="noopener noreferrer"
								className="block truncate text-primary text-sm hover:underline"
								aria-label={`Developer website: ${d.sellerUrl}`}
							>
								{d.sellerUrl.replace(/^https?:\/\/(www\.)?/, "")}
							</a>
						</div>
					)}
				</div>
			</section>

			{/* Languages */}
			{d.languageCodesISO2A && d.languageCodesISO2A.length > 0 && (
				<>
					<Separator />
					<section aria-label="Supported languages">
						<h2 className="mb-3 font-semibold text-muted-foreground text-sm uppercase tracking-wide">
							Languages
						</h2>
						<div className="flex flex-wrap gap-1.5">
							{Array.from(new Set(d.languageCodesISO2A)).map((lang) => (
								<Badge key={lang} variant="outline" className="text-xs">
									{lang}
								</Badge>
							))}
						</div>
					</section>
				</>
			)}

			{/* Content Advisories */}
			{d.advisories && d.advisories.length > 0 && (
				<>
					<Separator />
					<section aria-label="Content advisories">
						<h2 className="mb-3 flex items-center gap-1.5 font-semibold text-muted-foreground text-sm uppercase tracking-wide">
							<AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
							Content Advisories
						</h2>
						<ul className="space-y-1.5" role="list">
							{d.advisories.map((a) => (
								<li
									key={a}
									className="flex items-start gap-2 text-foreground text-sm"
								>
									<span
										className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/50"
										aria-hidden="true"
									/>
									{a}
								</li>
							))}
						</ul>
					</section>
				</>
			)}

			{/* Screenshots */}
			{d.screenshotUrls && d.screenshotUrls.length > 0 && (
				<>
					<Separator />
					<section aria-label="App screenshots">
						<h2 className="mb-3 font-semibold text-muted-foreground text-sm uppercase tracking-wide">
							Screenshots
						</h2>
						<div className="flex gap-3 overflow-x-auto pb-2">
							{d.screenshotUrls.map((url, i) => (
								<Image
									key={i}
									src={url}
									alt={`Screenshot ${i + 1}`}
									width={150}
									height={266}
									className="h-[266px] w-[150px] shrink-0 rounded-xl border object-cover shadow-sm"
									unoptimized
								/>
							))}
						</div>
					</section>
				</>
			)}

			{/* What's New */}
			{d.releaseNotes && (
				<>
					<Separator />
					<section aria-label="What's new">
						<h2 className="mb-2 font-semibold text-muted-foreground text-sm uppercase tracking-wide">
							What&apos;s New in {d.version}
						</h2>
						<ExpandableText text={d.releaseNotes} maxLines={6} />
					</section>
				</>
			)}

			{/* Description */}
			{d.description && (
				<>
					<Separator />
					<section aria-label="App description">
						<h2 className="mb-2 font-semibold text-muted-foreground text-sm uppercase tracking-wide">
							Description
						</h2>
						<ExpandableText text={d.description} maxLines={10} />
					</section>
				</>
			)}
		</div>
	);
}
