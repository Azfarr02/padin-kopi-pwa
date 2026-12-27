import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatPrice } from "@/lib/menu";
import { Skeleton } from "@/components/ui/skeleton";
import AdminOrderControls from "@/components/admin-order-controls";
import AdminOrderRefresh from "@/components/admin-order-refresh";
import AdminPushNotifications from "@/components/admin-push-notifications";
import { connection } from "next/server";

const PAGE_SIZE = 15;

type Params = Promise<{ view?: string | string[]; page?: string | string[] }>;

type Order = {
  id: string;
  queue_number: number;
  customer_name: string;
  customer_phone: string;
  total_in_sen: number;
  order_date: string;
  created_at: string;
  status: string;
  pickup_mode: string;
  pickup_at: string | null;
  is_test: boolean;
  order_items: {
    id: string;
    product_name: string;
    unit_price_in_sen: number;
    quantity: number;
    less_ice: boolean;
    less_sweet: boolean;
  }[];
  payment_receipts: {
    id: string;
    status: string;
    is_test: boolean;
  }[];
};

const statusLabels: Record<string, string> = {
  awaiting_payment: "Awaiting payment",
  payment_submitted: "Payment submitted",
  payment_rejected: "Payment rejected",
  confirmed: "Confirmed",
  preparing: "Preparing",
  ready: "Ready for pickup",
  completed: "Completed",
  cancelled: "Cancelled",
};

const pickupFormatter = new Intl.DateTimeFormat("en-MY", {
  timeZone: "Asia/Kuala_Lumpur",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

function href(view: string, page: number) {
  return "/admin/orders?view=" + view + "&page=" + page;
}

async function OrdersContent({ searchParams }: { searchParams: Params }) {
  await connection();

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: profile, error: roleError } = await supabase
    .from("profiles").select("role").eq("id", user.id).single();
  if (roleError || profile?.role !== "admin") redirect("/admin");

  const params = await searchParams;
  const view = params.view === "all" ? "all" : params.view === "test" ? "test" : "incoming";
  const candidate = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Number.isSafeInteger(candidate) && candidate >= 1 && candidate <= 1000 ? candidate : 1;
  const start = (page - 1) * PAGE_SIZE;

  let query = supabase.from("orders").select(
    "id,queue_number,customer_name,customer_phone,total_in_sen,order_date,created_at,status,pickup_mode,pickup_at,is_test,order_items(id,product_name,unit_price_in_sen,quantity,less_ice,less_sweet),payment_receipts(id,status,is_test)"
  ).eq("is_test", view === "test");

  if (view === "incoming") {
    query = query.in("status", ["payment_submitted", "confirmed", "preparing", "ready"]);
  }

  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(start, start + PAGE_SIZE);

  const results = (data ?? []) as unknown as Order[];
  const orders = results.slice(0, PAGE_SIZE);
  const hasNext = results.length > PAGE_SIZE;

  return (
    <main className="mx-auto min-h-svh max-w-6xl px-5 py-8">
      <Link href="/admin" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />
        Back to dashboard
      </Link>

      <header className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-3xl font-semibold">Orders</h1>
        <AdminOrderRefresh />
      </header>
      <AdminPushNotifications />

      <nav aria-label="Filter orders" className="mt-5 grid grid-cols-3 gap-2">
        {([
          ["incoming", "Incoming"],
          ["all", "All live"],
          ["test", "Test orders"],
        ] as const).map(([value, label]) => (
          <Link key={value} href={href(value, 1)}
            aria-current={view === value ? "page" : undefined}
            className={"flex min-h-11 items-center justify-center rounded-lg px-2 py-2 text-center text-sm font-medium " +
              (view === value ? "bg-primary text-primary-foreground" : "border border-border bg-card")}>
            {label}
          </Link>
        ))}
      </nav>

      {view === "test" && (
        <p className="mt-4 rounded-lg bg-amber-100 p-3 text-sm font-medium text-amber-900">
          Development orders only. Do not treat these as sales or real payments.
        </p>
      )}

      {error ? (
        <p role="alert" className="mt-6 rounded-xl border border-border p-5 text-sm">
          Unable to retrieve orders. Use Refresh to try again.
        </p>
      ) : orders.length === 0 ? (
        <p className="mt-8 rounded-xl border border-border p-6 text-center text-sm text-muted-foreground">
          {view === "incoming" ? "No incoming orders." : "No orders on this page."}
        </p>
      ) : (
        <section className="mt-6 grid items-start gap-4 lg:grid-cols-2">
          {orders.map((order) => {
            const pending = order.payment_receipts?.find(
              (receipt) => receipt.status === "submitted" && receipt.is_test === order.is_test
            );

            return (
              <article key={order.id} className="min-w-0 rounded-2xl border border-border bg-card p-5">
                <header className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Queue · {order.order_date}</p>
                    <h2 className="mt-1 font-serif text-3xl font-semibold tabular-nums">
                      {String(order.queue_number).padStart(3, "0")}
                    </h2>
                    <p className="mt-2 break-words font-medium">{order.customer_name}</p>
                    <a href={"tel:" + order.customer_phone} className="mt-1 block break-all text-sm text-muted-foreground underline underline-offset-2">
                      {order.customer_phone}
                    </a>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">{statusLabels[order.status] ?? order.status}</span>
                    {order.is_test && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">TEST</span>}
                  </div>
                </header>
                <AdminPushNotifications />

                <div className="mt-4 space-y-1 rounded-lg bg-muted p-3 text-sm">
                  <p>Pickup: <span className="font-medium">
                    {order.pickup_mode === "scheduled" && order.pickup_at
                      ? pickupFormatter.format(new Date(order.pickup_at))
                      : "ASAP"}
                  </span></p>
                  <p className="text-muted-foreground">Ordered at {pickupFormatter.format(new Date(order.created_at))}</p>
                </div>

                <div className="mt-4 divide-y divide-border">
                  {(order.order_items ?? []).map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium">{item.quantity}× {item.product_name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.less_ice ? "Less ice" : "Normal ice"} · {item.less_sweet ? "Less sweet" : "Normal sweet"}
                        </p>
                      </div>
                      <span className="whitespace-nowrap text-sm font-medium tabular-nums">
                        {formatPrice(item.unit_price_in_sen * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between border-t border-border pt-4">
                  <span className="font-medium">Total</span>
                  <span className="text-xl font-bold tabular-nums">{formatPrice(order.total_in_sen)}</span>
                </div>

                <AdminOrderControls
                  orderId={order.id}
                  status={order.status}
                  totalInSen={order.total_in_sen}
                  isTest={order.is_test}
                  pendingReceiptId={pending?.id ?? null}
                />
              </article>
            );
          })}
        </section>
      )}

      {!error && (page > 1 || hasNext) && (
        <div className="mt-6 flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link href={href(view, page - 1)} className="flex min-h-11 items-center gap-1 rounded-lg border border-border px-3 text-sm">
              <ChevronLeft className="h-4 w-4" /> Previous
            </Link>
          ) : <span />}
          <p className="text-sm text-muted-foreground">Page {page}</p>
          {hasNext && page < 1000 ? (
            <Link href={href(view, page + 1)} className="flex min-h-11 items-center gap-1 rounded-lg border border-border px-3 text-sm">
              Next <ChevronRight className="h-4 w-4" />
            </Link>
          ) : <span />}
        </div>
      )}
    </main>
  );
}

function OrdersSkeleton() {
  return (
    <main aria-busy="true" className="mx-auto max-w-6xl space-y-5 px-5 py-8">
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-11 w-full" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-64 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    </main>
  );
}

export default function AdminOrdersPage({ searchParams }: { searchParams: Params }) {
  return (
    <Suspense fallback={<OrdersSkeleton />}>
      <OrdersContent searchParams={searchParams} />
    </Suspense>
  );
}
