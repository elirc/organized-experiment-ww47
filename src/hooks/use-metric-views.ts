"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/http/client";
import { buildDefaultMetricFilter } from "@/lib/utils/metric-filter";

type MetricView = {
  id: string;
  name: string;
  visibility: "PRIVATE" | "SHARED";
  filters: {
    startDate: string;
    endDate: string;
    eventNames: string[];
    countries: string[];
    sourceIds: string[];
  };
  owner: {
    name: string;
    email: string;
  };
  createdAt: string;
};

export function useMetricViews() {
  return useQuery({
    queryKey: ["metric-views"],
    queryFn: () => fetchJson<MetricView[]>("/api/metric-views"),
  });
}

export function useCreateMetricView() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: {
      name: string;
      visibility: "PRIVATE" | "SHARED";
      filters?: ReturnType<typeof buildDefaultMetricFilter>;
    }) =>
      fetchJson<MetricView>("/api/metric-views", {
        method: "POST",
        body: JSON.stringify({
          ...payload,
          filters: payload.filters ?? buildDefaultMetricFilter(),
        }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["metric-views"] });
    },
  });
}
