"use client";

/**
 * What this file does:
 * Gives admins a lightweight role-management surface for seeded users.
 * What calls it:
 * src/app/dashboard/page.tsx.
 * What it calls:
 * src/hooks/use-users.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Assuming admin tools can skip UX polish even though they often control the riskiest operations in the system.
 */
import type { UserRole } from "@/types/auth";
import { useDashboardUsers, useUpdateUserRole } from "@/hooks/use-users";

export function UserAdminPanel() {
  const usersQuery = useDashboardUsers();
  const updateRoleMutation = useUpdateUserRole();

  return (
    <section className="panel-card">
      <div className="panel-header">
        <div>
          <p className="panel-eyebrow">Admin</p>
          <h2 className="panel-title">Role assignments</h2>
        </div>
      </div>
      <div className="mt-5 space-y-3">
        {usersQuery.data?.map((user) => (
          <div
            key={user.id}
            className="flex flex-col justify-between gap-3 rounded-[1.5rem] border border-black/8 bg-[var(--panel-muted)] p-4 md:flex-row md:items-center"
          >
            <div>
              <p className="font-semibold">{user.name}</p>
              <p className="text-sm text-[var(--muted)]">{user.email}</p>
            </div>
            <select
              className="rounded-2xl border border-black/10 bg-white px-4 py-3 text-sm"
              value={user.role}
              onChange={(event) =>
                updateRoleMutation.mutate({
                  userId: user.id,
                  role: event.target.value as UserRole,
                })
              }
            >
              <option value="ADMIN">ADMIN</option>
              <option value="ANALYST">ANALYST</option>
              <option value="INGESTOR">INGESTOR</option>
              <option value="VIEWER">VIEWER</option>
            </select>
          </div>
        ))}
      </div>
      {/* SENIOR NOTE: Role-management UIs need safe defaults because one misclick can become a privilege incident. */}
    </section>
  );
}
