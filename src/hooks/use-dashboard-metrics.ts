"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/http/client";
import {
  buildDefaultMetricFilter,
  buildMetricFilterSearchParams,
  type MetricFilterInput,
} from "@/lib/utils/metric-filter";

type MetricOverviewResponse = {
  totals: {
    totalEvents: number;
    bucketedUniqueActors: number;
    totalRevenue: number;
    rowsMatched: number;
  };
  topEvents: { eventName: string; totalEvents: number }[];
  availableSources: { id: string; name: string; status: string }[];
};

type MetricTrendResponse = { date: string; totalEvents: number; totalRevenue: number }[];

export function useMetricOverview(filter: MetricFilterInput = buildDefaultMetricFilter()) {
  const search = buildMetricFilterSearchParams(filter);

  return useQuery({
    queryKey: ["metric-overview", search],
    queryFn: () =>
      fetchJson<MetricOverviewResponse>(`/api/metrics/overview?${search}`),
  });
}

export function useMetricTrends(filter: MetricFilterInput = buildDefaultMetricFilter()) {
  const search = buildMetricFilterSearchParams(filter);

  return useQuery({
    queryKey: ["metric-trends", search],
    queryFn: () => fetchJson<MetricTrendResponse>(`/api/metrics/trends?${search}`),
  });
}
