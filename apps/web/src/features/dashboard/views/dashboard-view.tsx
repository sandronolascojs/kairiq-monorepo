"use client";

import { memo } from "react";
import { useQueryState } from "nuqs";
import { useDashboardStats, useRecentChanges } from "@/features/dashboard/api";
import { dashboardPageParams } from "@/lib/search-params";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DataPagination } from "@/components/ui/data-pagination";
import { getCountryFlag } from "@/config/constants";
import { Info, TrendingDown, TrendingUp, Minus, AlertCircle } from "lucide-react";
import type { RankChangeType } from "@/lib/types";

const CHANGES_TABLE_HEADER = (
  <TableHeader>
    <TableRow>
      <TableHead>Keyword</TableHead>
      <TableHead>App</TableHead>
      <TableHead>Country</TableHead>
      <TableHead className="text-right">Rank</TableHead>
      <TableHead className="text-right">Prev</TableHead>
      <TableHead>Change</TableHead>
    </TableRow>
  </TableHeader>
);

const STATS_SKELETON = (
  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
    {Array.from({ length: 6 }).map((_, i) => (
      <Card key={i}>
        <CardHeader className="pb-2"><Skeleton className="h-4 w-24" /></CardHeader>
        <CardContent><Skeleton className="h-8 w-12" /></CardContent>
      </Card>
    ))}
  </div>
);

const CHANGES_SKELETON = (
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead>Keyword</TableHead>
        <TableHead>App</TableHead>
        <TableHead>Country</TableHead>
        <TableHead className="text-right">Rank</TableHead>
        <TableHead className="text-right">Prev</TableHead>
        <TableHead>Change</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {Array.from({ length: 6 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell><Skeleton className="h-4 w-28" /></TableCell>
          <TableCell><Skeleton className="h-4 w-24" /></TableCell>
          <TableCell><Skeleton className="h-4 w-10" /></TableCell>
          <TableCell className="text-right"><Skeleton className="h-4 w-8 ml-auto" /></TableCell>
          <TableCell className="text-right"><Skeleton className="h-4 w-8 ml-auto" /></TableCell>
          <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

const EMPTY_CHANGES = (
  <div className="flex flex-col items-center justify-center py-12 text-center">
    <Info className="mb-3 h-10 w-10 text-muted-foreground" />
    <p className="font-medium">No rank changes yet</p>
    <p className="text-sm text-muted-foreground">
      Add apps and keywords, then run tracking to see results here.
    </p>
  </div>
);

const RankBadge = memo(function RankBadge({ type }: { type: RankChangeType }) {
  switch (type) {
    case "IMPROVED":
      return (
        <Badge variant="default" className="bg-green-600 gap-1">
          <TrendingUp className="h-3 w-3" /> Improved
        </Badge>
      );
    case "DROPPED":
      return (
        <Badge variant="destructive" className="gap-1">
          <TrendingDown className="h-3 w-3" /> Dropped
        </Badge>
      );
    case "NEW":
      return <Badge className="bg-blue-600 gap-1">New</Badge>;
    case "LOST":
      return (
        <Badge variant="outline" className="text-orange-600 gap-1">
          <AlertCircle className="h-3 w-3" /> Lost
        </Badge>
      );
    default:
      return (
        <Badge variant="secondary" className="gap-1">
          <Minus className="h-3 w-3" /> Stable
        </Badge>
      );
  }
});

const StatCard = memo(function StatCard({
  label,
  value,
  className,
}: {
  label: string;
  value: string | number;
  className?: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
      </CardHeader>
      <CardContent>
        <p className={`text-2xl font-bold ${className ?? ""}`}>{value}</p>
      </CardContent>
    </Card>
  );
});

export function DashboardView() {
  const [page, setPage] = useQueryState("page", dashboardPageParams.page);
  const stats = useDashboardStats();
  const recentChanges = useRecentChanges({ page: page ?? 1, limit: 10 });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">ASO keyword rank tracking overview</p>
      </div>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          Estimated ASO rank is based on App Store search results. Data is
          search-based and may vary by country and time.
        </AlertDescription>
      </Alert>

      {stats.isLoading ? (
        STATS_SKELETON
      ) : stats.data ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Tracked Apps" value={stats.data.totalTrackedApps} />
          <StatCard label="Active Keywords" value={stats.data.totalActiveKeywords} />
          <StatCard label="Avg Rank" value={stats.data.avgLatestRank ?? "—"} />
          <StatCard label="Improved Today" value={stats.data.improvedToday} className="text-green-600" />
          <StatCard label="Dropped Today" value={stats.data.droppedToday} className="text-red-600" />
          <StatCard label="Not Found" value={stats.data.notFoundToday} className="text-orange-600" />
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Recent Rank Changes</CardTitle>
          <CardDescription>
            Latest keyword ranking changes across your tracked apps
          </CardDescription>
        </CardHeader>
        <CardContent>
          {recentChanges.isLoading ? (
            CHANGES_SKELETON
          ) : recentChanges.data && recentChanges.data.items.length > 0 ? (
            <Table>
              {CHANGES_TABLE_HEADER}
              <TableBody>
                {recentChanges.data.items.map((change) => (
                  <TableRow key={`${change.keywordId}-${change.checkedAt}`}>
                    <TableCell className="font-medium">{change.keyword}</TableCell>
                    <TableCell className="text-muted-foreground">{change.appName}</TableCell>
                    <TableCell>{getCountryFlag(change.country)} {change.country}</TableCell>
                    <TableCell className="text-right font-mono">{change.currentRank ?? "—"}</TableCell>
                    <TableCell className="text-right font-mono text-muted-foreground">{change.previousRank ?? "—"}</TableCell>
                    <TableCell><RankBadge type={change.changeType} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            EMPTY_CHANGES
          )}
        </CardContent>
      </Card>

      {recentChanges.data && recentChanges.data.totalPages > 1 ? (
        <DataPagination
          page={recentChanges.data.page}
          totalPages={recentChanges.data.totalPages}
          onPageChange={(p) => setPage(p)}
        />
      ) : null}
    </div>
  );
}
