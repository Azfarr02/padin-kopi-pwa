import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import {
  Coffee,
  LogOut,
  ShieldCheck,
  Package,
  ShoppingBag,
  ArrowUpRight,
} from "lucide-react";

import StoreControls from "@/components/store-controls";
import { createClient } from "@/lib/supabase/server";
import { logout } from "@/app/login/actions";
import { Skeleton } from "@/components/ui/skeleton";

async function AdminDashboard() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name, role")
    .eq("id", user.id)
    .single();

  if (error || profile?.role !== "admin") {
    return (
      <main className="mx-auto max-w-lg px-5 py-16 text-center">
        <h1 className="font-serif text-3xl font-semibold">
          Access denied
        </h1>

        <p className="mt-3 text-sm text-muted-foreground">
          You do not have permission to access this dashboard.
        </p>

        <form action={logout} className="mt-6">
          <button
            type="submit"
            className="rounded-lg bg-primary px-5 py-3 text-primary-foreground"
          >
            Sign out
          </button>
        </form>
      </main>
    );
  }

  const { data: storeSettings, error: storeError } =
    await supabase
      .from("store_settings")
      .select("accepting_orders")
      .eq("id", 1)
      .single();

  return (
    <main className="mx-auto min-h-svh max-w-6xl px-5 py-8">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Coffee className="h-7 w-7 text-primary" />

          <div>
            <h1 className="font-serif text-xl font-semibold">
              Admin dashboard
            </h1>

            <p className="text-sm text-muted-foreground">
              Pa&apos;din Kopi Ais Nilai
            </p>
          </div>
        </div>

        <form action={logout}>
          <button
            type="submit"
            aria-label="Sign out"
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-border transition-colors hover:bg-muted"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </form>
      </header>

      <section className="mt-8 rounded-2xl border border-border bg-card p-6">
        <div className="flex items-center gap-2 text-green-700 dark:text-green-400">
          <ShieldCheck className="h-5 w-5" />

          <span className="text-sm font-medium">
            Administrator
          </span>
        </div>

        <h2 className="mt-4 font-serif text-3xl font-semibold">
          Welcome, {profile.display_name || "Owner"}
        </h2>

        <p className="mt-2 text-sm text-muted-foreground">
          Manage your coffee stall from one place.
        </p>
      </section>

      {!storeError && storeSettings ? (
        <StoreControls
          acceptingOrders={storeSettings.accepting_orders}
        />
      ) : (
        <p
          role="alert"
          className="mt-6 rounded-xl border border-border p-4 text-sm text-destructive"
        >
          Unable to load store settings.
        </p>
      )}

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <section className="flex flex-col rounded-2xl border border-border bg-card p-6">
          <ShoppingBag className="h-7 w-7 text-primary" />

          <h2 className="mt-4 font-serif text-2xl font-semibold">
            Order management
          </h2>

          <p className="mt-2 flex-1 text-sm text-muted-foreground">
            View incoming orders, verify payments and
            manage order preparation.
          </p>

          <Link
            href="/admin/orders"
            className="mt-5 flex min-h-12 items-center justify-between gap-3 rounded-xl bg-primary px-5 py-3 font-medium text-primary-foreground transition-colors hover:bg-primary/90 motion-safe:active:scale-[0.97]"
          >
            Manage orders
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </section>

        <section className="flex flex-col rounded-2xl border border-border bg-card p-6">
          <Package className="h-7 w-7 text-primary" />

          <h2 className="mt-4 font-serif text-2xl font-semibold">
            Product management
          </h2>

          <p className="mt-2 flex-1 text-sm text-muted-foreground">
            Manage drink availability and sold-out products.
          </p>

          <Link
            href="/admin/products"
            className="mt-5 flex min-h-12 items-center justify-between gap-3 rounded-xl bg-primary px-5 py-3 font-medium text-primary-foreground transition-colors hover:bg-primary/90 motion-safe:active:scale-[0.97]"
          >
            Manage products
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </section>
      </div>
      <section className="mt-6 rounded-2xl border border-border bg-card p-6">
      <h2 className="font-serif text-2xl font-semibold">
        Sales analytics
      </h2>

      <p className="mt-2 text-sm text-muted-foreground">
        Monitor revenue, paid orders and best-selling drinks.
      </p>

      <Link
        href="/admin/analytics"
       className="mt-5 flex min-h-12 items-center justify-center rounded-xl bg-primary px-5 py-3 font-medium text-primary-foreground transition-colors hover:bg-primary/90"
      >
        View analytics
      </Link>
    </section>
    </main>
  );
}

function DashboardSkeleton() {
  return (
    <main
      aria-busy="true"
      className="mx-auto max-w-6xl space-y-8 px-5 py-8"
    >
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-48 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />

      <div className="grid gap-5 sm:grid-cols-2">
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    </main>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <AdminDashboard />
    </Suspense>
  );
}