import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { readCustomerSession } from "@/lib/customer-session";
import { createClient } from "@/lib/supabase/server";
import { CheckoutAccountNotice } from "@/components/order-account-scope";
import MyOrders from "@/components/my-orders";
import {
  ACTIVE_ORDER_STATUSES, PAST_ORDER_STATUSES, ORDERS_PAGE_SIZE, parseOrdersPage,
  type CustomerOrderSummary, type OrderView,
} from "@/lib/customer-orders";

type Params = Promise<{ view?: string | string[]; page?: string | string[] }>;

async function OrdersContent({ searchParams }: { searchParams: Params }) {
  await connection();
  const session = await readCustomerSession();

  if (session.kind === "signed-out") redirect("/login");
  if (session.kind === "admin") redirect("/admin");
  if (session.kind !== "customer") return <CheckoutAccountNotice />;

  const params = await searchParams;
  const view: OrderView = params.view === "past" ? "past" : "active";
  const page = parseOrdersPage(params.page);
  const start = (page - 1) * ORDERS_PAGE_SIZE;

  // User-scoped SSR client: RLS remains enabled, plus explicit ownership filter.
  // Only send fields needed for display, never request_hash or phone numbers.
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("id,order_date,queue_number,pickup_mode,pickup_at,total_in_sen,status,is_test,order_items(id,product_name,quantity,less_ice,less_sweet)")
    .eq("customer_id", session.id)
    .in("status", view === "active" ? ACTIVE_ORDER_STATUSES : PAST_ORDER_STATUSES)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(start, start + ORDERS_PAGE_SIZE);

  if (error) console.error("Customer orders query failed:", error.code);
  const rows: CustomerOrderSummary[] = error ? [] : (data ?? []);

  return <MyOrders orders={rows.slice(0, ORDERS_PAGE_SIZE)} view={view} page={page}
    hasNext={rows.length > ORDERS_PAGE_SIZE && page < 1000} unavailable={!!error} />;
}

export default function MyOrdersPage({ searchParams }: { searchParams: Params }) {
  return (
    <Suspense fallback={<p role="status" className="p-8 text-center text-sm text-muted-foreground">Loading…</p>}>
      <OrdersContent searchParams={searchParams} />
    </Suspense>
  );
}
