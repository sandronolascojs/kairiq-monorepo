"use client";

import { useQueryState } from "nuqs";
import {
	useKeywordApps,
	useKeywordDetail,
	useKeywordsToggleFavorite,
} from "@/features/keyword-detail/api";
import { STALE } from "@/lib/query-client";
import { keywordDetailPageParams } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import { getCountry, getCountryFlag } from "@/config/constants";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft, Star, Globe, TrendingUp,
  Search, BarChart3, ExternalLink, ChevronLeft, ChevronRight,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { DataPagination } from "@/components/ui/data-pagination";
import { toast } from "sonner";

const APPS_PAGE_SIZE = 50;

// ─── Types ────────────────────────────────────────────────────────────────────

type TopApp = {
  position: number;
  appId: string;
  appName: string;
  developerName?: string | null;
  iconUrl?: string | null;
  rating?: number | null;
  ratingCount?: number | null;
};

type TrackedInRanking = {
  trackedAppId: string;
  appId: string;
  appName: string;
  iconUrl: string;
  position: number;
};

type CountryData = {
  country: string;
  popularity: number | null;
  difficulty: number | null;
  opportunity: number | null;
  trendDirection: "up" | "down" | "stable" | "new";
  popularityDelta: number;
  metricsUpdatedAt: Date | string | null;
  totalResults: number | null;
  apps: TopApp[];
  trackedInRanking: TrackedInRanking[];
};

// ─── Metric helpers ───────────────────────────────────────────────────────────

function MetricBar({ value, colorClass }: { value: number; colorClass: string }) {
  return (
    <div className="h-1.5 w-20 rounded-full bg-muted overflow-hidden shrink-0">
      <div className={cn("h-full rounded-full", colorClass)} style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  );
}

function popColor(v: number) {
  if (v >= 70) return "bg-green-500";
  if (v >= 40) return "bg-yellow-400";
  return "bg-yellow-300";
}
function diffColor(v: number) {
  if (v >= 70) return "bg-red-500";
  if (v >= 40) return "bg-orange-400";
  return "bg-yellow-400";
}
function oppColor(v: number) {
  if (v >= 70) return "bg-emerald-500";
  if (v >= 40) return "bg-sky-400";
  return "bg-slate-400";
}

// ─── Country card ─────────────────────────────────────────────────────────────

function CountryRow({ c, isSelected, onClick }: { c: CountryData; isSelected: boolean; onClick: () => void }) {
  const flag = getCountry(c.country)?.flag ?? "";
  const countryName = getCountry(c.country)?.name ?? c.country;

  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full px-4 py-3 text-left transition-colors group relative",
        isSelected
          ? "bg-primary/5 border-l-2 border-l-primary"
          : "border-l-2 border-l-transparent hover:bg-muted/40",
      )}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-semibold">{flag} {countryName}</span>
        {c.trackedInRanking.length > 0 && (
          <div className="flex items-center gap-1">
            {c.trackedInRanking.map((ta) => (
              <span
                key={ta.trackedAppId}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums",
                  ta.position <= 3 ? "bg-amber-500/15 text-amber-500"
                    : ta.position <= 10 ? "bg-green-500/15 text-green-500"
                    : "bg-muted text-muted-foreground",
                )}
              >
                <Image src={ta.iconUrl} alt="" width={12} height={12} className="rounded-[2px]" unoptimized />
                #{ta.position}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <MetricPill label="Pop" value={c.popularity} type="pop" />
        <MetricPill label="Diff" value={c.difficulty} type="diff" />
        <MetricPill label="Opp" value={c.opportunity} type="opp" />
      </div>
    </button>
  );
}

function MetricPill({ label, value, type }: { label: string; value: number | null; type: "pop" | "diff" | "opp" }) {
  const colorClass =
    value === null ? "text-muted-foreground/40"
    : type === "pop"
      ? value >= 70 ? "text-green-500" : value >= 40 ? "text-yellow-500" : "text-muted-foreground"
    : type === "diff"
      ? value >= 70 ? "text-red-500" : value >= 40 ? "text-orange-500" : "text-emerald-500"
    : "text-sky-500";

  return (
    <div className="flex items-center gap-1 rounded-md bg-muted/50 px-2 py-1">
      <span className="text-[9px] uppercase font-semibold text-muted-foreground/60 tracking-wide">{label}</span>
      <span className={cn("text-xs font-bold tabular-nums", colorClass)}>{value ?? "\u2014"}</span>
    </div>
  );
}

// ─── App row ──────────────────────────────────────────────────────────────────

function AppRow({ app, isTracked }: { app: { position: number; appId: string; appName: string; developerName: string | null; iconUrl: string | null; averageRating: number | null; ratingCount: number | null; isTracked: boolean }; isTracked: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 px-4 py-2.5 transition-colors",
        isTracked ? "bg-primary/5 hover:bg-primary/8" : "hover:bg-muted/30",
      )}
    >
      <span className={cn(
        "w-6 shrink-0 text-center text-[13px] font-bold tabular-nums",
        app.position <= 3 ? "text-amber-500" : app.position <= 10 ? "text-green-600" : "text-muted-foreground",
      )}>
        {app.position}
      </span>

      {app.iconUrl ? (
        <Image
          src={app.iconUrl} alt="" width={36} height={36}
          className={cn("shrink-0 rounded-[8px] object-cover", isTracked && "ring-2 ring-primary/40")}
          unoptimized
        />
      ) : (
        <div className="h-9 w-9 shrink-0 rounded-[8px] bg-muted flex items-center justify-center">
          <span className="text-[10px] text-muted-foreground/60 font-bold">{app.position}</span>
        </div>
      )}

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold leading-tight">
          {app.appName}
          {isTracked && (
            <span className="ml-1.5 inline-flex items-center rounded-full bg-primary/15 px-1.5 py-0 text-[9px] font-semibold text-primary uppercase tracking-wide">
              yours
            </span>
          )}
        </p>
        {app.developerName && (
          <p className="truncate text-[11px] text-muted-foreground">{app.developerName}</p>
        )}
      </div>

      {app.averageRating != null && (
        <div className="shrink-0 flex items-center gap-0.5 text-[11px] text-muted-foreground">
          <Star className="h-3 w-3 text-amber-400 fill-amber-400" />
          <span className="tabular-nums">{Number(app.averageRating).toFixed(1)}</span>
          {app.ratingCount != null && (
            <span className="text-muted-foreground/50">
              ({app.ratingCount >= 1000 ? `${(app.ratingCount / 1000).toFixed(0)}k` : app.ratingCount})
            </span>
          )}
        </div>
      )}

      <Tooltip>
        <TooltipTrigger asChild>
          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 shrink-0" asChild>
            <Link href={`/store/${app.appId}`} aria-label={`View ${app.appName}`}>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </Button>
        </TooltipTrigger>
        <TooltipContent>View in App Store</TooltipContent>
      </Tooltip>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function KeywordDetailClient({ keyword }: { keyword: string }) {
  const [selectedCountry, setSelectedCountry] = useQueryState(
    "country",
    keywordDetailPageParams.country,
  );
  const [appsPage, setAppsPage] = useQueryState(
    "appsPage",
    keywordDetailPageParams.appsPage,
  );

  const detail = useKeywordDetail({ keyword }, { staleTime: STALE.medium });
  const toggleFavorite = useKeywordsToggleFavorite();

  const data = detail.data;
  const isFavorite = data?.isFavorite ?? false;
  const countries = data?.countries ?? [];

  const activeCountry =
    countries.find((c) => c.country === (selectedCountry || "US")) ??
    countries[0] ?? null;

  const activeCountryCode = activeCountry?.country ?? "US";

  const appsQuery = useKeywordApps(
    {
      keyword,
      country: activeCountryCode,
      page: appsPage,
      pageSize: APPS_PAGE_SIZE,
    },
    { enabled: !!activeCountry, staleTime: STALE.medium },
  );

  const trackedAppIds = new Set(
    (activeCountry?.trackedInRanking ?? []).map((t) => t.appId),
  );

  const bestCountry = [...countries].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))[0];

  // When switching country, reset to page 1
  const handleCountryChange = (country: string) => {
    void setSelectedCountry(country);
    void setAppsPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Back + header */}
      <div className="flex items-start gap-3">
        <Link
          href="/keywords"
          className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Keywords
        </Link>
      </div>

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">&ldquo;{keyword}&rdquo;</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {detail.isLoading ? (
              <Skeleton className="h-4 w-40 inline-block" />
            ) : (
              <>
                {countries.length} {countries.length === 1 ? "country" : "countries"} with data
                {bestCountry?.metricsUpdatedAt && (
                  <span className="ml-2 opacity-60">
                    · Updated {new Date(bestCountry.metricsUpdatedAt).toLocaleDateString()}
                  </span>
                )}
              </>
            )}
          </p>
        </div>

        <button
          onClick={() =>
            toggleFavorite.mutate(
              { keyword, country: activeCountryCode },
              {
                onSuccess: (data) =>
                  toast.success(
                    data.isFavorite
                      ? `"${keyword}" added to favorites`
                      : `"${keyword}" removed from favorites`,
                  ),
                onError: (err) => toast.error(err.message),
              },
            )
          }
          disabled={toggleFavorite.isPending || detail.isLoading}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
            isFavorite
              ? "border-amber-400 bg-amber-400/10 text-amber-600 dark:text-amber-400"
              : "border-border text-muted-foreground hover:border-amber-400 hover:text-amber-500",
          )}
          aria-pressed={isFavorite}
        >
          <Star className={cn("h-4 w-4", isFavorite && "fill-amber-400 text-amber-400")} />
          {isFavorite ? "Favorited" : "Add to favorites"}
        </button>
      </div>

      {/* Summary cards */}
      {detail.isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-xl border bg-card p-4 space-y-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-7 w-10" />
            </div>
          ))}
        </div>
      ) : bestCountry ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {([
            { label: "Popularity", value: bestCountry.popularity, color: bestCountry.popularity !== null ? popColor(bestCountry.popularity) : null, icon: <TrendingUp className="h-3.5 w-3.5" />, isCount: false },
            { label: "Difficulty", value: bestCountry.difficulty, color: bestCountry.difficulty !== null ? diffColor(bestCountry.difficulty) : null, icon: <BarChart3 className="h-3.5 w-3.5" />, isCount: false },
            { label: "Opportunity", value: bestCountry.opportunity, color: bestCountry.opportunity !== null ? oppColor(bestCountry.opportunity) : null, icon: <Globe className="h-3.5 w-3.5" />, isCount: false },
            { label: "Total Results", value: bestCountry.totalResults, color: null, icon: <Search className="h-3.5 w-3.5" />, isCount: true },
          ]).map(({ label, value, color, icon, isCount }) => (
            <div key={label} className="rounded-xl border bg-card p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-medium uppercase tracking-wide">
                {icon} {label}
              </div>
              <div className="flex items-end gap-2">
                <span className="text-2xl font-bold tabular-nums">
                  {value !== null && value !== undefined
                    ? isCount ? value.toLocaleString() : value
                    : "\u2014"}
                </span>
                {!isCount && value !== null && value !== undefined && (
                  <div className="mb-1.5 flex-1">
                    <MetricBar value={value as number} colorClass={color ?? "bg-muted"} />
                  </div>
                )}
              </div>
              {!isCount && (
                <p className="text-[11px] text-muted-foreground">
                  Best: {getCountryFlag(bestCountry.country)} {bestCountry.country}
                </p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border bg-card p-8 text-center">
          <Search className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="font-medium">No data for &ldquo;{keyword}&rdquo;</p>
          <p className="text-sm text-muted-foreground mt-1">
            This keyword hasn&apos;t been scraped yet.
          </p>
        </div>
      )}

      {/* Two-panel: country list + paginated app rankings */}
      {(detail.isLoading || countries.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">

          {/* Left: country list */}
          <div className="rounded-xl border bg-background shadow-sm overflow-hidden flex flex-col">
            <div className="border-b bg-muted/20 px-4 py-2.5 shrink-0">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                {countries.length > 0 ? `${countries.length} Countries` : "Countries"}
              </p>
            </div>
            <div className="divide-y divide-border/60 overflow-y-auto max-h-[600px]">
              {detail.isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="px-4 py-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-4 w-12 rounded-full" />
                    </div>
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-6 w-14 rounded-md" />
                      <Skeleton className="h-6 w-14 rounded-md" />
                      <Skeleton className="h-6 w-14 rounded-md" />
                    </div>
                  </div>
                ))
              ) : (
                countries.map((c) => (
                  <CountryRow
                    key={c.country}
                    c={c as CountryData}
                    isSelected={activeCountry?.country === c.country}
                    onClick={() => handleCountryChange(c.country)}
                  />
                ))
              )}
            </div>
          </div>

          {/* Right: paginated app rankings */}
          <div className="rounded-xl border bg-card shadow-sm overflow-hidden flex flex-col">
            {/* Header */}
            <div className="px-4 py-2.5 border-b bg-muted/20 flex items-center justify-between gap-3 shrink-0">
              <div>
                <p className="text-sm font-semibold">
                  {activeCountry
                    ? <>{getCountry(activeCountry.country)?.flag} {getCountry(activeCountry.country)?.name ?? activeCountry.country} — Apps</>
                    : "Select a country"
                  }
                </p>
                {appsQuery.data?.pagination && (
                  <p className="text-[11px] text-muted-foreground">
                    Showing {((appsPage - 1) * APPS_PAGE_SIZE) + 1}
                    {"\u2013"}
                    {Math.min(appsPage * APPS_PAGE_SIZE, appsQuery.data.pagination.total)}
                    {" "}of {appsQuery.data.pagination.total.toLocaleString()} apps
                  </p>
                )}
              </div>
              {activeCountry && (
                <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
                  {activeCountry.popularity !== null && (
                    <span>Pop <strong className="text-foreground">{activeCountry.popularity}</strong></span>
                  )}
                  {activeCountry.difficulty !== null && (
                    <span>Diff <strong className="text-foreground">{activeCountry.difficulty}</strong></span>
                  )}
                  {activeCountry.opportunity !== null && (
                    <span>Opp <strong className="text-foreground">{activeCountry.opportunity}</strong></span>
                  )}
                </div>
              )}
            </div>

            {/* App list */}
            {(detail.isLoading || appsQuery.isLoading) ? (
              <div className="divide-y divide-border/40">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 px-4 py-2.5">
                    <Skeleton className="h-4 w-5 shrink-0" />
                    <Skeleton className="h-9 w-9 rounded-[8px] shrink-0" />
                    <div className="flex-1 space-y-1">
                      <Skeleton className="h-3.5 w-40" />
                      <Skeleton className="h-3 w-28" />
                    </div>
                  </div>
                ))}
              </div>
            ) : appsQuery.data?.apps && appsQuery.data.apps.length > 0 ? (
              <>
                <div className="divide-y divide-border/50 overflow-y-auto flex-1">
                  {appsQuery.data.apps.map((app) => (
                    <AppRow
                      key={`${app.appId}-${app.position}`}
                      app={app}
                      isTracked={app.isTracked}
                    />
                  ))}
                </div>

                {/* Pagination */}
                {appsQuery.data.pagination.totalPages > 1 && (
                  <div className="border-t bg-muted/10 px-4 py-3">
                    <DataPagination
                      page={appsPage}
                      totalPages={appsQuery.data.pagination.totalPages}
                      onPageChange={(p) => setAppsPage(p)}
                    />
                  </div>
                )}
              </>
            ) : activeCountry ? (
              <div className="flex flex-col items-center gap-2 py-12 text-center">
                <Search className="h-8 w-8 text-muted-foreground/30" />
                <p className="text-sm font-medium">No app data</p>
                <p className="text-xs text-muted-foreground">Run the scraper to collect ranking data for this keyword.</p>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
