"use client";

import { useTrackingHistory } from "@/features/app-detail/api";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { getCountryFlag } from "@/config/constants";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { format } from "date-fns";

interface RankHistoryChartProps {
  trackedKeywordId: string;
  keyword: string;
  country: string;
}

export function RankHistoryChart({
  trackedKeywordId,
  keyword,
  country,
}: RankHistoryChartProps) {
  const history = useTrackingHistory({ trackedKeywordId, limit: 30 });

  if (history.isLoading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Skeleton className="h-48 w-full" />
        </CardContent>
      </Card>
    );
  }

  const data = history.data
    ? [...history.data]
        .reverse()
        .map((s) => ({
          date: format(new Date(s.checkedAt), "MM/dd"),
          rank: s.rankPosition,
          notFound: s.rankPosition === null,
        }))
    : [];

  const latestRank = history.data?.[0]?.rankPosition;
  const previousRank = history.data?.[1]?.rankPosition ?? history.data?.[0]?.previousRank;
  const delta =
    latestRank !== null &&
    latestRank !== undefined &&
    previousRank !== null &&
    previousRank !== undefined
      ? previousRank - latestRank
      : null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">{keyword}</CardTitle>
            <CardDescription>
              {getCountryFlag(country)} {country}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold font-mono">
              {latestRank ?? "—"}
            </span>
            {delta !== null && (
              <Badge
                variant={
                  delta > 0 ? "default" : delta < 0 ? "destructive" : "secondary"
                }
                className={delta > 0 ? "bg-green-600" : ""}
              >
                {delta > 0 ? `+${delta}` : delta}
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {data.length > 0 ? (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 12 }}
                className="text-muted-foreground"
              />
              <YAxis
                reversed
                domain={[1, "auto"]}
                tick={{ fontSize: 12 }}
                className="text-muted-foreground"
                label={{
                  value: "Rank",
                  angle: -90,
                  position: "insideLeft",
                  style: { fontSize: 12 },
                }}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload;
                  return (
                    <div className="rounded-md border bg-background px-3 py-2 shadow-sm">
                      <p className="text-sm font-medium">{d.date}</p>
                      <p className="text-sm text-muted-foreground">
                        {d.notFound ? "Not found" : `Rank #${d.rank}`}
                      </p>
                    </div>
                  );
                }}
              />
              <Line
                type="monotone"
                dataKey="rank"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
            No rank data yet. Run tracking to collect snapshots.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
