export const ACTIVE_ORDER_STATUSES = [
  "awaiting_payment", "payment_submitted", "payment_rejected", "confirmed", "preparing", "ready",
];
export const PAST_ORDER_STATUSES = ["completed", "cancelled"];
export const ORDERS_PAGE_SIZE = 12;

export type OrderView = "active" | "past";

export type CustomerOrderSummary = {
  id: string;
  order_date: string;
  queue_number: number;
  pickup_mode: string;
  pickup_at: string | null;
  total_in_sen: number;
  status: string;
  is_test: boolean;
  order_items: {
    id: string;
    product_name: string;
    quantity: number;
    less_ice: boolean;
    less_sweet: boolean;
  }[];
};

export function parseOrdersPage(raw: unknown): number {
  if (typeof raw !== "string" || !/^[1-9][0-9]{0,3}$/.test(raw)) return 1;
  return Math.min(Number(raw), 1000);
}

export function ordersHref(view: OrderView, page = 1) {
  return "/account/orders?view=" + view + (page > 1 ? "&page=" + page : "");
}
