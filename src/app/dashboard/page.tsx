import { DashboardOverview } from "@/components/dashboard/dashboard-overview";
import { UserAdminPanel } from "@/components/dashboard/user-admin-panel";
import { requirePageSession } from "@/lib/auth/session";

export default async function DashboardPage() {
  const session = await requirePageSession("view_metrics");

  return (
    <div className="space-y-6">
      <section className="panel-card">
        <p className="panel-eyebrow">Overview</p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight">
          Reporting control room
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-8 text-[var(--muted)]">
          The dashboard reads from daily rollups, not raw event scans, so the
          metric surfaces stay fast while the raw event log remains available for
          auditing and replay.
        </p>
      </section>
      <DashboardOverview />
      {session.role === "ADMIN" ? <UserAdminPanel /> : null}
    </div>
  );
}
