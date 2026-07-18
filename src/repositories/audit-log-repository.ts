/**
 * What this file does:
 * Writes append-only audit log entries for auth, ingestion, and job workflows.
 * What calls it:
 * src/services/auth-service.ts, src/services/event-ingestion-service.ts, src/services/aggregation-job-service.ts, and src/services/user-service.ts.
 * What it calls:
 * Prisma auditLog writes through src/lib/prisma/client.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Logging only errors and losing the actor/context needed to explain a successful but harmful action later.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma/client";
import type { DbClient } from "@/types/db";

function getDb(db?: DbClient) {
  return db ?? prisma;
}

export async function createAuditLog(
  data: {
    actorUserId?: string | null;
    action:
      | "LOGIN_SUCCESS"
      | "LOGIN_FAILURE"
      | "LOGOUT"
      | "EVENT_INGESTED"
      | "JOB_ENQUEUED"
      | "JOB_STARTED"
      | "JOB_COMPLETED"
      | "JOB_FAILED"
      | "METRIC_VIEW_CREATED"
      | "USER_ROLE_UPDATED";
    entityType: string;
    entityId?: string | null;
    detail: Prisma.InputJsonObject;
  },
  db?: DbClient,
) {
  return getDb(db).auditLog.create({
    data: {
      actorUserId: data.actorUserId,
      action: data.action,
      entityType: data.entityType,
      entityId: data.entityId,
      detail: data.detail,
    },
  });
}

// SENIOR NOTE: Audit logs only help after an incident if the actor, entity, and reason are structured enough to query quickly.
