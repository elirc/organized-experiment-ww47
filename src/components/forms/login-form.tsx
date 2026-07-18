"use client";

/**
 * What this file does:
 * Renders the dashboard sign-in form and calls the login API.
 * What calls it:
 * src/app/login/page.tsx.
 * What it calls:
 * src/app/api/auth/login/route.ts through fetch and Next.js router navigation.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Handling API errors optimistically in the page component and duplicating form state across the tree.
 */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@example.com");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const payload = await response.json();

      if (!response.ok || !payload.ok) {
        setError(payload.error?.message ?? "Unable to sign in.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    });
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit}>
      <div className="space-y-2">
        <label className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">
          Email
        </label>
        <input
          className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-sm outline-none ring-0 transition focus:border-[var(--accent)]"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <label className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">
          Password
        </label>
        <input
          className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-sm outline-none ring-0 transition focus:border-[var(--accent)]"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      {error ? (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <button
        className="w-full rounded-2xl bg-[var(--ink)] px-4 py-3 text-sm font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-70"
        disabled={isPending}
        type="submit"
      >
        {isPending ? "Signing in..." : "Sign in to dashboard"}
      </button>
      <div className="rounded-3xl border border-black/8 bg-[var(--panel-muted)] p-4 text-sm text-[var(--muted)]">
        <p className="font-semibold text-[var(--ink)]">Seeded demo accounts</p>
        <p>
          admin@example.com, analyst@example.com, ingestor@example.com,
          viewer@example.com
        </p>
        <p>Password: password123</p>
      </div>
      {/* SENIOR NOTE: Auth forms should surface server errors clearly; silent failures create support noise and hide real login issues. */}
    </form>
  );
}
