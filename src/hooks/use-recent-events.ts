"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/http/client";

type RecentEvent = {
  id: string;
  eventName: string;
  occurredAt: string;
  pagePath: string;
  country: string;
  userExternalId?: string | null;
  revenueAmount?: string | null;
  source: {
    name: string;
  };
};

export function useRecentEvents() {
  return useQuery({
    queryKey: ["recent-events"],
    queryFn: () => fetchJson<RecentEvent[]>("/api/events/recent"),
  });
}
