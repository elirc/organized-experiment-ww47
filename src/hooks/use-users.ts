"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/http/client";
import type { UserRole } from "@/types/auth";

type DashboardUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
};

export function useDashboardUsers() {
  return useQuery({
    queryKey: ["dashboard-users"],
    queryFn: () => fetchJson<DashboardUser[]>("/api/users"),
  });
}

export function useUpdateUserRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: { userId: string; role: UserRole }) =>
      fetchJson<DashboardUser>("/api/users", {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["dashboard-users"] });
    },
  });
}
