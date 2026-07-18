import { LoginForm } from "@/components/forms/login-form";

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(194,111,28,0.22),_transparent_28%),linear-gradient(180deg,#e9dfcf_0%,#f7f2ea_100%)] px-4 py-8">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-[2.5rem] border border-black/8 bg-[var(--panel)] p-8 shadow-[0_24px_90px_rgba(63,44,21,0.1)] md:p-10">
          <p className="font-mono text-xs uppercase tracking-[0.35em] text-[var(--muted)]">
            Backoffice Analytics
          </p>
          <h1 className="mt-6 max-w-2xl text-5xl font-extrabold tracking-tight text-[var(--ink)]">
            Watch ingestion health, roll up events, and keep reporting honest.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-[var(--muted)]">
            This dashboard models a backend-heavy product workflow: raw event
            intake, durable aggregation jobs, role-aware reporting APIs, and
            saved metric views for operators and analysts.
          </p>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            <FeatureCard
              title="Event ingestion"
              body="Machine-facing POST ingestion with source-key validation before raw writes."
            />
            <FeatureCard
              title="Aggregation jobs"
              body="Queued daily rollups with explicit status transitions and audit logs."
            />
            <FeatureCard
              title="Protected views"
              body="Session auth, RBAC guardrails, and owner-aware saved reporting views."
            />
          </div>
        </section>
        <section className="rounded-[2.5rem] border border-black/8 bg-white/90 p-8 shadow-[0_24px_90px_rgba(63,44,21,0.1)] md:p-10">
          <p className="font-mono text-xs uppercase tracking-[0.35em] text-[var(--muted)]">
            Access portal
          </p>
          <h2 className="mt-4 text-3xl font-bold tracking-tight">Sign in</h2>
          <p className="mt-3 text-sm leading-7 text-[var(--muted)]">
            Use one of the seeded users to explore the different permission
            boundaries in the app.
          </p>
          <div className="mt-8">
            <LoginForm />
          </div>
        </section>
      </div>
    </main>
  );
}

function FeatureCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-[1.75rem] border border-black/8 bg-[var(--panel-muted)] p-5">
      <p className="text-lg font-bold">{title}</p>
      <p className="mt-2 text-sm leading-7 text-[var(--muted)]">{body}</p>
    </div>
  );
}
