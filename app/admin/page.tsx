import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowUpRight, ChartColumn, Coffee, ShoppingBag } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { logout } from "@/app/login/actions";
import { Skeleton } from "@/components/ui/skeleton";
import StoreControls from "@/components/store-controls";
import AdminPushNotifications from "@/components/admin-push-notifications";
import AdminShell from "@/components/admin-shell";

async function AdminDashboard() {
  await connection();
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) redirect("/login");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name, role")
    .eq("id", user.id)
    .single();

  if (error || profile?.role !== "admin") {
    return (
      <main className="mx-auto max-w-lg px-5 py-16 text-center">
        <h1 className="font-serif text-3xl font-semibold">Access denied</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          You do not have permission to access this dashboard.
        </p>
        <form action={logout} className="mt-6">
          <button type="submit" className="min-h-11 rounded-xl bg-primary px-5 py-3 font-medium text-primary-foreground">
            Sign out
          </button>
        </form>
      </main>
    );
  }

  const { data: storeSettings, error: settingsError } = await supabase
    .from("store_settings")
    .select("accepting_orders")
    .eq("id", 1)
    .single();

  return (
    <AdminShell active="dashboard">
      <h1 className="break-words font-serif text-3xl font-semibold tracking-tight sm:text-5xl">
        Welcome, {profile.display_name || "Owner"}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">Pa’din Kopi Ais Nilai</p>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-4">
          <section className="rounded-3xl bg-primary p-6 text-primary-foreground shadow-[0_8px_24px_rgba(86,51,25,0.12)] sm:p-7">
            <ShoppingBag className="h-7 w-7" aria-hidden="true" />
            <h2 className="mt-4 font-serif text-3xl font-semibold">Incoming orders</h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed">
              Verify receipts, prepare drinks and mark orders ready for pickup.
            </p>
            <Link
              href="/admin/orders"
              prefetch={false}
              className="mt-5 flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl bg-[#fffaf3] px-5 py-3 font-semibold text-[#633d29] transition-colors hover:bg-[#f0e4d5] motion-safe:active:scale-[0.97]"
            >
              Manage orders
              <ArrowUpRight className="h-5 w-5 shrink-0" aria-hidden="true" />
            </Link>
          </section>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {[
              { href: "/admin/products", title: "Manage products", detail: "Update drink availability", Icon: Coffee },
              { href: "/admin/analytics", title: "Sales analytics", detail: "Review verified sales", Icon: ChartColumn },
            ].map(({ href, title, detail, Icon }) => (
              <Link key={href} href={href} prefetch={false}
                className="flex min-w-0 items-start gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-muted motion-safe:active:scale-[0.97]">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold">{title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
                </div>
                <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>

        <div className="min-w-0">
          <div className="[&>section]:mt-0">
          {storeSettings && !settingsError ? (
            <StoreControls acceptingOrders={storeSettings.accepting_orders} />
          ) : (
            <p role="alert" className="rounded-2xl border border-border bg-card p-5 text-sm text-destructive">
              Unable to load store settings.
            </p>
          )}
          </div>
          <div id="notifications" className="scroll-mt-6">
            <AdminPushNotifications />
          </div>
        </div>
      </div>
    </AdminShell>
  );
}

function DashboardSkeleton() {
  return (
    <main aria-busy="true" className="mx-auto min-h-svh max-w-6xl space-y-5 px-4 py-8">
      <Skeleton className="h-12 w-48" />
      <Skeleton className="h-14 w-full rounded-xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-48 w-full rounded-3xl" />
        <Skeleton className="h-64 w-full rounded-3xl" />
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
