"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/http/client";

type AggregationJob = {
  id: string;
  targetDate: string;
  status: "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED";
  queuedAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  errorMessage?: string | null;
  createdBy: {
    name: string;
    email: string;
  };
};

export function useAggregationJobs() {
  return useQuery({
    queryKey: ["aggregation-jobs"],
    queryFn: () => fetchJson<AggregationJob[]>("/api/jobs/aggregation"),
  });
}

export function useEnqueueAggregationJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: { targetDate: string }) =>
      fetchJson<AggregationJob>("/api/jobs/aggregation", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["aggregation-jobs"] });
    },
  });
}

export function useProcessNextJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      fetchJson<{ processedJob: AggregationJob | null }>(
        "/api/internal/jobs/process-next",
        {
          method: "POST",
          body: JSON.stringify({}),
        },
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["aggregation-jobs"] });
      await queryClient.invalidateQueries({ queryKey: ["metric-overview"] });
      await queryClient.invalidateQueries({ queryKey: ["metric-trends"] });
    },
  });
}
