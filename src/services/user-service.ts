/**
 * What this file does:
 * Handles admin-facing user management rules such as role updates.
 * What calls it:
 * src/app/api/users/route.ts.
 * What it calls:
 * src/repositories/user-repository.ts and src/repositories/audit-log-repository.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Allowing the last admin to demote themselves and turning a product bug into an incident.
 */
import { prisma } from "@/lib/prisma/client";
import { AppError } from "@/lib/http/app-error";
import { createAuditLog } from "@/repositories/audit-log-repository";
import {
  countActiveAdmins,
  findUserById,
  listUsers,
  updateUserRole,
} from "@/repositories/user-repository";
import type { UserRole } from "@/types/auth";

export async function listDashboardUsers() {
  return listUsers();
}

export async function updateDashboardUserRole(input: {
  actorUserId: string;
  userId: string;
  role: UserRole;
}) {
  return prisma.$transaction(async (tx) => {
    const user = await findUserById(input.userId, tx);

    if (!user) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found.");
    }

    if (user.role === "ADMIN" && input.role !== "ADMIN") {
      const activeAdmins = await countActiveAdmins(tx);

      // We enforce the invariant in the service layer so every admin entry point shares the same safety check.
      if (activeAdmins <= 1) {
        throw new AppError(
          409,
          "LAST_ADMIN_PROTECTION",
          "You cannot remove the final active admin.",
        );
      }
    }

    const updatedUser = await updateUserRole(input.userId, input.role, tx);

    await createAuditLog(
      {
        actorUserId: input.actorUserId,
        action: "USER_ROLE_UPDATED",
        entityType: "User",
        entityId: updatedUser.id,
        detail: {
          role: input.role,
        },
      },
      tx,
    );

    return updatedUser;
  });
}

// SENIOR NOTE: Admin-management code needs invariant checks in the backend because operational accidents rarely come through the "happy" UI.
