export const userRoles = ["ADMIN", "ANALYST", "INGESTOR", "VIEWER"] as const;

export type UserRole = (typeof userRoles)[number];

export const permissions = [
  "view_metrics",
  "view_raw_events",
  "create_metric_views",
  "manage_jobs",
  "manage_users",
  "ingest_events",
] as const;

export type Permission = (typeof permissions)[number];

export type AppSession = {
  sessionId: string;
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  expiresAt: Date;
};
