"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Coffee, LoaderCircle } from "lucide-react";
import { login } from "./actions";

export default function LoginPage() {
  const [state, formAction, pending] =
    useActionState(login, { error: "" });

  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <Coffee className="h-8 w-8" />
          </div>

          <h1 className="font-serif text-3xl font-semibold">
            Welcome back
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Pa&apos;din Kopi Ais Nilai
          </p>
        </div>

        <form
          action={formAction}
          className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-sm"
        >
          <div className="space-y-2">
            <label
              htmlFor="email"
              className="text-sm font-medium"
            >
              Email address
            </label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              className="h-12 w-full rounded-lg border border-border bg-background px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="password"
              className="text-sm font-medium"
            >
              Password
            </label>

            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              className="h-12 w-full rounded-lg border border-border bg-background px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          {state.error && (
            <p
              role="alert"
              className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
            >
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60 motion-safe:active:scale-[0.97]"
          >
            {pending && (
              <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" />
            )}

            {pending ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <Link
          href="/"
          className="mt-6 block text-center text-sm text-muted-foreground hover:text-foreground"
        >
          Back to menu
        </Link>
      </div>
    </main>
  );
}