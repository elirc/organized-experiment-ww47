"use client";

/**
 * What this file does:
 * Renders the authenticated dashboard chrome, role-aware navigation, and logout action.
 * What calls it:
 * src/app/dashboard/layout.tsx.
 * What it calls:
 * src/lib/auth/permissions.ts for navigation visibility and the logout API route for sign-out.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Hiding links in the UI but forgetting that the backend still needs the actual authorization checks.
 */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { getNavigationItems } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils/cn";
import type { AppSession } from "@/types/auth";

export function DashboardShell({
  session,
  children,
}: {
  session: AppSession;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const navItems = getNavigationItems(session.role);

  function handleLogout() {
    startTransition(async () => {
      await fetch("/api/auth/logout", {
        method: "POST",
      });

      router.push("/login");
      router.refresh();
    });
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(194,111,28,0.16),_transparent_28%),linear-gradient(180deg,#f5f0e8_0%,#ece4d6_100%)]">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl gap-6 px-4 py-6 md:px-6">
        <aside className="hidden w-72 shrink-0 rounded-[2rem] border border-black/8 bg-[var(--panel)] p-6 shadow-[0_24px_90px_rgba(63,44,21,0.08)] lg:flex lg:flex-col">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.35em] text-[var(--muted)]">
              Operations
            </p>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight">
              Admin Analytics
            </h1>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Raw events, aggregation jobs, and saved reporting views.
            </p>
          </div>
          <nav className="mt-8 space-y-2">
            {navItems.map((item) => (
              <Link
                key={item.href}
                className={cn(
                  "block rounded-2xl px-4 py-3 text-sm font-semibold transition",
                  pathname === item.href
                    ? "bg-[var(--ink)] text-white"
                    : "text-[var(--muted)] hover:bg-[var(--panel-muted)] hover:text-[var(--ink)]",
                )}
                href={item.href}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto rounded-[1.75rem] border border-black/8 bg-[var(--panel-muted)] p-4">
            <p className="text-sm font-semibold">{session.name}</p>
            <p className="mt-1 text-sm text-[var(--muted)]">{session.email}</p>
            <p className="mt-3 inline-flex rounded-full bg-white px-3 py-1 font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent)]">
              {session.role}
            </p>
            <button
              className="mt-4 w-full rounded-2xl border border-black/10 px-4 py-3 text-sm font-semibold transition hover:bg-white disabled:opacity-70"
              disabled={isPending}
              onClick={handleLogout}
              type="button"
            >
              {isPending ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </aside>
        <div className="flex min-h-screen flex-1 flex-col">
          <header className="rounded-[2rem] border border-black/8 bg-[var(--panel)] px-5 py-4 shadow-[0_18px_60px_rgba(63,44,21,0.08)] lg:hidden">
            <p className="text-sm font-semibold">{session.name}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  className={cn(
                    "rounded-full px-4 py-2 text-sm font-semibold",
                    pathname === item.href
                      ? "bg-[var(--ink)] text-white"
                      : "bg-[var(--panel-muted)] text-[var(--ink)]",
                  )}
                  href={item.href}
                >
                  {item.label}
                </Link>
              ))}
              <button
                className="rounded-full border border-black/10 px-4 py-2 text-sm font-semibold"
                disabled={isPending}
                onClick={handleLogout}
                type="button"
              >
                Sign out
              </button>
            </div>
          </header>
          <main className="mt-6 flex-1">{children}</main>
        </div>
      </div>
      {/* SENIOR NOTE: UI role-aware navigation is only a usability layer; the API routes still carry the real permission enforcement. */}
    </div>
  );
}
