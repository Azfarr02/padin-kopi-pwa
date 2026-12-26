import { Suspense } from "react";
import { redirect } from "next/navigation";
import StoreControls from "@/components/store-controls";
import Link from "next/link";
import {
  Coffee,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { logout } from "@/app/login/actions";
import { Skeleton } from "@/components/ui/skeleton";

async function AdminDashboard() {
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
        <section className="mt-6 rounded-2xl border border-border bg-card p-6">
        <h2 className="font-serif text-2xl font-semibold">
          Product management
        </h2>

        <p className="mt-2 text-sm text-muted-foreground">
          Manage drink availability and sold-out products.
        </p>

        <Link
          href="/admin/products"
          className="mt-5 flex min-h-12 items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 motion-safe:active:scale-[0.97]"
        >
          Manage products
       </Link>
      </section>
      <section className="mt-6 rounded-2xl border border-border bg-card p-6">
        <h2 className="font-serif text-2xl font-semibold">
          Order management
        </h2>

        <p className="mt-2 text-sm text-muted-foreground">
          View incoming orders, verify payments and
          manage order preparation.
        </p>

        <Link
          href="/admin/orders"
          className="mt-5 flex min-h-12 items-center justify-center rounded-xl bg-primary px-5 py-3 font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Manage orders
        </Link>
      </section>
      </main>
    );
  }

  const { data: storeSettings } = await supabase
  .from("store_settings")
  .select("accepting_orders")
  .eq("id", 1)
  .single();
  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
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
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-border"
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
          {storeSettings ? (
      <StoreControls
          acceptingOrders={storeSettings.accepting_orders}
      />
    ) : (
      <p role="alert" className="mt-6 text-sm text-destructive">
        Unable to load store settings.
      </p>
    )}
    </main>
  );
}

function DashboardSkeleton() {
  return (
    <main className="mx-auto max-w-6xl space-y-8 px-5 py-8">
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-48 w-full rounded-2xl" />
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