/**
 * What this file does:
 * Centralizes role-to-permission mapping for dashboard and API authorization.
 * What calls it:
 * src/lib/http/route-guards.ts, src/lib/auth/session.ts, and UI files that tailor navigation by role.
 * What it calls:
 * Static permission tables defined in this file only.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Checking roles directly in many places instead of defining permissions once and reusing them.
 */
import type { Permission, UserRole } from "@/types/auth";

const rolePermissions: Record<UserRole, Permission[]> = {
  ADMIN: [
    "view_metrics",
    "view_raw_events",
    "create_metric_views",
    "manage_jobs",
    "manage_users",
    "ingest_events",
  ],
  ANALYST: ["view_metrics", "view_raw_events", "create_metric_views"],
  INGESTOR: ["manage_jobs", "ingest_events"],
  VIEWER: ["view_metrics", "create_metric_views"],
};

export function hasPermission(role: UserRole, permission: Permission) {
  return rolePermissions[role].includes(permission);
}

export function assertPermission(role: UserRole, permission: Permission) {
  if (!hasPermission(role, permission)) {
    throw new Error(`Role ${role} does not have permission ${permission}.`);
  }
}

export function getNavigationItems(role: UserRole) {
  return [
    {
      href: "/dashboard",
      label: "Overview",
      visible: hasPermission(role, "view_metrics"),
    },
    {
      href: "/dashboard/events",
      label: "Raw Events",
      visible: hasPermission(role, "view_raw_events"),
    },
    {
      href: "/dashboard/views",
      label: "Metric Views",
      visible: hasPermission(role, "create_metric_views"),
    },
    {
      href: "/dashboard/jobs",
      label: "Jobs",
      visible: hasPermission(role, "manage_jobs"),
    },
  ].filter((item) => item.visible);
}

// SENIOR NOTE: Permission drift is a real product risk; one new role added here but not documented or tested can silently unlock the wrong endpoints.
