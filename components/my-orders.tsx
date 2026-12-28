"use client";

import { useCallback, useEffect, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight, RefreshCw, ShoppingBag } from "lucide-react";
import CustomerShell from "@/components/customer-shell";
import { useLanguage } from "@/hooks/use-language";
import { useOrderRealtime } from "@/hooks/use-order-realtime";
import { formatPrice } from "@/lib/menu";
import { ordersHref, type CustomerOrderSummary, type OrderView } from "@/lib/customer-orders";

const labels: Record<string, [string, string]> = {
  awaiting_payment: ["Awaiting payment", "Menunggu bayaran"],
  payment_submitted: ["Verifying payment", "Mengesahkan bayaran"],
  payment_rejected: ["Payment not verified", "Bayaran belum disahkan"],
  confirmed: ["Order confirmed", "Pesanan disahkan"],
  preparing: ["Preparing", "Sedang disediakan"],
  ready: ["Ready for pickup", "Sedia diambil"],
  completed: ["Completed", "Selesai"],
  cancelled: ["Cancelled", "Dibatalkan"],
};

type Props = {
  orders: CustomerOrderSummary[];
  view: OrderView;
  page: number;
  hasNext: boolean;
  unavailable: boolean;
};

export default function MyOrders({ orders, view, page, hasNext, unavailable }: Props) {
  const { language } = useLanguage();
  const ms = language === "ms";
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const refresh = useCallback(() => {
    startTransition(() => router.refresh());
  }, [router, startTransition]);
  const live = useOrderRealtime("customer", refresh);

  useEffect(() => {
    function check() {
      if (document.visibilityState === "visible") refresh();
    }
    const timer = setInterval(check, live ? 60000 : 15000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [refresh, live]);

  const dateFormat = new Intl.DateTimeFormat(ms ? "ms-MY" : "en-MY", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kuala_Lumpur",
  });
  const timeFormat = new Intl.DateTimeFormat(ms ? "ms-MY" : "en-MY", {
    hour: "numeric", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur",
  });

  return (
    <CustomerShell language={language}>
      <Link href="/account" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />{ms ? "Akaun saya" : "My account"}
      </Link>
      <div className="mt-3 flex items-center justify-between gap-3">
        <h1 className="font-serif text-4xl font-semibold tracking-tight">{ms ? "Pesanan saya" : "My orders"}</h1>
        <button type="button" onClick={refresh} disabled={refreshing} aria-label={ms ? "Muat semula" : "Refresh orders"}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border disabled:opacity-50">
          <RefreshCw className={"h-5 w-5 " + (refreshing ? "motion-safe:animate-spin" : "")} />
        </button>
      </div>
      <nav aria-label={ms ? "Jenis pesanan" : "Order filters"} className="mt-6 grid grid-cols-2 rounded-xl border border-border bg-muted p-1 text-sm font-semibold">
        {(["active", "past"] as const).map((tab) => (
          <Link key={tab} href={ordersHref(tab)} prefetch={false} aria-current={view === tab ? "page" : undefined}
            className={"rounded-lg px-3 py-3 text-center " + (view === tab ? "bg-card text-primary shadow-sm" : "text-muted-foreground")}>
            {tab === "active" ? (ms ? "Aktif" : "Active") : (ms ? "Terdahulu" : "Past orders")}
          </Link>
        ))}
      </nav>

      {unavailable ? (
        <p role="alert" className="mt-5 rounded-xl border border-border bg-card p-5 text-sm text-destructive">
          {ms ? "Pesanan tidak dapat dimuatkan. Cuba lagi." : "Unable to load orders. Please refresh."}
        </p>
      ) : orders.length === 0 ? (
        <div className="mt-5 rounded-3xl border border-border bg-card p-8 text-center">
          <ShoppingBag className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <h2 className="mt-4 font-serif text-xl font-semibold">{ms ? "Tiada pesanan" : "No orders yet"}</h2>
          <Link href={page > 1 ? ordersHref(view) : "/#menu"} className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-primary px-5 py-2 font-medium text-primary-foreground">
            {page > 1 ? (ms ? "Halaman pertama" : "First page") : (ms ? "Lihat menu" : "Explore menu")}
          </Link>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {orders.map((order) => {
            const label = labels[order.status]?.[ms ? 1 : 0] ?? order.status;
            const pickup = order.pickup_mode === "scheduled" && order.pickup_at
              ? timeFormat.format(new Date(order.pickup_at)) : (ms ? "Secepat mungkin" : "ASAP");
            const good = ["confirmed", "preparing", "ready", "completed"].includes(order.status);
            return (
              <article key={order.id} className="rounded-3xl border border-border bg-card p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">{dateFormat.format(new Date(order.order_date + "T00:00:00+08:00"))}</p>
                    <h2 className="mt-1 font-serif text-2xl font-semibold">#{String(order.queue_number).padStart(3, "0")}</h2>
                  </div>
                  <span className={"rounded-full px-3 py-1.5 text-xs font-semibold " + (good ? "bg-green-100 text-green-800" : order.status === "cancelled" || order.status === "payment_rejected" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900")}>{label}</span>
                </div>
                {order.is_test && <p className="mt-2 text-xs font-semibold text-amber-800">{ms ? "Pesanan ujian" : "Test order"}</p>}
                <p className="mt-3 text-sm text-muted-foreground">{ms ? "Pengambilan" : "Pickup"}: {pickup}</p>
                <ul className="mt-4 space-y-3 border-t border-border pt-4">
                  {order.order_items.map((item) => (
                    <li key={item.id} className="text-sm">
                      <p className="font-medium wrap-break-word">{item.quantity} × {item.product_name}</p>
                      {(item.less_ice || item.less_sweet) && <p className="mt-1 text-xs text-muted-foreground">
                        {[item.less_ice ? (ms ? "Kurang ais" : "Less ice") : null, item.less_sweet ? (ms ? "Kurang manis" : "Less sweet") : null].filter(Boolean).join(" · ")}
                      </p>}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
                  <span className="text-xl font-bold tabular-nums">{formatPrice(order.total_in_sen)}</span>
                  <Link href={"/payment?order=" + order.id} prefetch={false} className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
                    {["awaiting_payment", "payment_rejected"].includes(order.status) ? (ms ? "Lihat bayaran" : "View payment") : (ms ? "Lihat pesanan" : "View order")}
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {(page > 1 || hasNext) && (
        <nav aria-label={ms ? "Halaman" : "Pagination"} className="mt-6 flex items-center justify-between gap-2 text-sm">
          {page > 1 ? <Link href={ordersHref(view, page - 1)} prefetch={false} className="rounded-lg border border-border px-4 py-3">{ms ? "Sebelum" : "Previous"}</Link> : <span />}
          <span className="text-muted-foreground">{ms ? "Halaman" : "Page"} {page}</span>
          {hasNext ? <Link href={ordersHref(view, page + 1)} prefetch={false} className="rounded-lg border border-border px-4 py-3">{ms ? "Seterusnya" : "Next"}</Link> : <span />}
        </nav>
      )}
    </CustomerShell>
  );
}
