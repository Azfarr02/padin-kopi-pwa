import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, CalendarDays, ChartColumn, Coffee, ReceiptText, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatPrice } from "@/lib/menu";
import { getMalaysiaDateTime } from "@/lib/store-hours";
import { Skeleton } from "@/components/ui/skeleton";
import SalesChart, { type DailySales } from "@/components/sales-chart";

type Params = Promise<{ from?: string | string[]; to?: string | string[] }>;

type SalesAnalytics = {
  todayRevenueInSen: number;
  revenueInSen: number;
  paidOrders: number;
  cups: number;
  daily: DailySales[];
  bestSellers: { name: string; cups: number }[];
};

const DAY_MS = 86400000;
const PATH = "/admin/analytics";

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function daysBefore(date: string, days: number) {
  return new Date(Date.parse(date + "T00:00:00Z") - days * DAY_MS)
    .toISOString().slice(0, 10);
}

function rangeLink(from: string, to: string) {
  return PATH + "?" + new URLSearchParams({ from, to }).toString();
}

function count(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isSalesAnalytics(value: unknown): value is SalesAnalytics {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  return count(data.todayRevenueInSen) && count(data.revenueInSen) &&
    count(data.paidOrders) && count(data.cups) &&
    Array.isArray(data.daily) && data.daily.every((day) =>
      day && validDate(day.date) && count(day.revenueInSen) && count(day.paidOrders)
    ) &&
    Array.isArray(data.bestSellers) && data.bestSellers.every((item) =>
      item && typeof item.name === "string" && count(item.cups)
    );
}

async function AnalyticsContent({ searchParams }: { searchParams: Params }) {
  // Admin metrics must render per request, never enter public static caches.
  await connection();

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: profile, error: roleError } = await supabase
    .from("profiles").select("role").eq("id", user.id).single();
  if (roleError || profile?.role !== "admin") redirect("/admin");

  const today = getMalaysiaDateTime().date;
  const params = await searchParams;
  const defaultFrom = daysBefore(today, 6);
  const hasCustomRange = params.from !== undefined || params.to !== undefined;
  const validRange = validDate(params.from) && validDate(params.to) &&
    params.from <= params.to && params.to <= today &&
    Date.parse(params.to) - Date.parse(params.from) <= 89 * DAY_MS;

  const from = validRange ? params.from as string : defaultFrom;
  const to = validRange ? params.to as string : today;

  const { data, error } = await supabase.rpc("get_sales_analytics", {
    p_from: from,
    p_to: to,
  });

  if (error) console.error("Sales analytics query failed:", error.code);
  const sales = !error && isSalesAnalytics(data) ? data : null;

  return (
    <main className="mx-auto min-h-svh max-w-6xl px-5 py-8">
      <Link href="/admin" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to dashboard
      </Link>
      <header className="mt-6">
        <h1 className="font-serif text-3xl font-semibold">Sales analytics</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Verified live payments by verification date, Malaysia time.
        </p>
      </header>

      <section className="mt-6 rounded-2xl border border-border bg-card p-5">
        <h2 className="flex items-center gap-2 font-medium">
          <CalendarDays className="h-5 w-5" /> Date range
        </h2>
        <nav aria-label="Sales periods" className="mt-4 grid grid-cols-3 gap-2">
          {([
            ["Today", today],
            ["7 days", defaultFrom],
            ["30 days", daysBefore(today, 29)],
          ] as const).map(([label, start]) => (
            <Link
              key={label}
              href={rangeLink(start, today)}
              prefetch={false}
              aria-current={from === start && to === today ? "page" : undefined}
              className={"flex min-h-11 items-center justify-center rounded-lg border px-2 text-sm font-medium " +
                (from === start && to === today
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border hover:bg-muted")}
            >
              {label}
            </Link>
          ))}
        </nav>
        <form action={PATH} method="get" className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="min-w-0 text-sm font-medium">
            From
            <input name="from" type="date" defaultValue={from} max={today} required
              className="mt-2 block min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3" />
          </label>
          <label className="min-w-0 text-sm font-medium">
            To
            <input name="to" type="date" defaultValue={to} max={today} required
              className="mt-2 block min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3" />
          </label>
          <button type="submit" className="min-h-11 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground">
            Apply
          </button>
        </form>
        <p className="mt-3 text-xs text-muted-foreground">Maximum selected range: 90 days.</p>
        {hasCustomRange && !validRange && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            Invalid date range. Showing the most recent seven days.
          </p>
        )}
      </section>

      {!sales ? (
        <section role="alert" className="mt-6 rounded-xl border border-border bg-card p-6">
          <h2 className="font-semibold">Unable to load sales analytics</h2>
          <p className="mt-2 text-sm text-muted-foreground">Please refresh and try again.</p>
          <Link href={rangeLink(from, to)} className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
            Try again
          </Link>
        </section>
      ) : (
        <>
          <section className="mt-6 rounded-2xl border border-border bg-primary p-5 text-primary-foreground">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium">Today&apos;s verified sales</span>
              <Wallet className="h-5 w-5" />
            </div>
            <p className="mt-3 break-words text-3xl font-bold tabular-nums sm:text-4xl">
              {formatPrice(sales.todayRevenueInSen)}
            </p>
          </section>

          <section aria-label="Selected period totals" className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Verified revenue", value: formatPrice(sales.revenueInSen), Icon: Wallet },
              { label: "Paid orders", value: sales.paidOrders.toLocaleString("en-MY"), Icon: ReceiptText },
              { label: "Paid cups", value: sales.cups.toLocaleString("en-MY"), Icon: Coffee },
              { label: "Average order", value: formatPrice(sales.paidOrders ? Math.round(sales.revenueInSen / sales.paidOrders) : 0), Icon: ChartColumn },
            ].map(({ label, value, Icon }) => (
              <article key={label} className="min-w-0 rounded-xl border border-border bg-card p-4">
                <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
                <p className="mt-3 text-sm text-muted-foreground">{label}</p>
                <p className="mt-1 break-words text-xl font-semibold tabular-nums">{value}</p>
              </article>
            ))}
          </section>

          <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <section className="min-w-0 rounded-2xl border border-border bg-card p-5">
              <h2 className="font-serif text-2xl font-semibold">Daily sales</h2>
              {sales.paidOrders === 0 && (
                <p role="status" className="mt-2 text-sm text-muted-foreground">
                  No verified live payments for this period.
                </p>
              )}
              <div className="mt-5">
                <SalesChart data={sales.daily} />
              </div>
            </section>

            <section className="min-w-0 rounded-2xl border border-border bg-card p-5">
              <h2 className="font-serif text-2xl font-semibold">Best-selling drinks</h2>
              {sales.bestSellers.length === 0 ? (
                <p className="mt-5 text-sm text-muted-foreground">No paid drinks for this period.</p>
              ) : (
                <ol className="mt-4 space-y-4">
                  {sales.bestSellers.map((item) => (
                    <li key={item.name}>
                      <div className="flex items-start justify-between gap-3 text-sm">
                        <span className="min-w-0 break-words font-medium">{item.name}</span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">{item.cups} sold</span>
                      </div>
                      <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{
                          width: (sales.bestSellers[0].cups ? item.cups / sales.bestSellers[0].cups * 100 : 0) + "%",
                        }} />
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
          <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
            Gross verified receipts before fees or expenses; not profit. Test orders,
            unverified payments and payments without a recorded received amount are
            excluded. Paid cups are ordered quantities, not completed pickups.
            Refund adjustments are not included.
          </p>
        </>
      )}
    </main>
  );
}

function AnalyticsSkeleton() {
  return (
    <main aria-busy="true" className="mx-auto max-w-6xl space-y-5 px-5 py-8">
      <Skeleton className="h-10 w-44" />
      <Skeleton className="h-48 w-full rounded-2xl" />
      <Skeleton className="h-28 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((key) => <Skeleton key={key} className="h-28 w-full rounded-xl" />)}
      </div>
      <Skeleton className="h-80 w-full rounded-2xl" />
    </main>
  );
}

export default function AnalyticsPage({ searchParams }: { searchParams: Params }) {
  return (
    <Suspense fallback={<AnalyticsSkeleton />}>
      <AnalyticsContent searchParams={searchParams} />
    </Suspense>
  );
}
