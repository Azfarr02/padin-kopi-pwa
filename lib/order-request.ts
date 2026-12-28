"use client";

export type OrderDraft = {
  customerName: string;
  customerPhone: string;
  orderDate: string;
  pickupMode: "asap" | "scheduled";
  pickupTime: string | null;
  items: {
    slug: string;
    quantity: number;
    lessIce: boolean;
    lessSweet: boolean;
    expectedPriceInSen: number;
  }[];
};

export type OrderReceipt = {
  orderId: string;
  queueNumber: number;
  totalInSen: number;
  status: string;
  orderDate: string;
  requestId: string;
};

export class OrderRejectedError extends Error {}

const PENDING_PREFIX = "padin-pending-order-v2:";
const RECEIPT_PREFIX = "padin-order-receipt-v2:";
let activeAccount: string | null = null;

export function getActiveOrderAccount(): string | null {
  return activeAccount;
}

export function activateOrderAccount(accountId: string) {
  if (activeAccount === accountId) return;
  activeAccount = accountId;
  window.dispatchEvent(new Event(RECEIPT_EVENT));
}

function keys(accountId: string) {
  return {
    pending: PENDING_PREFIX + accountId,
    receipt: RECEIPT_PREFIX + accountId,
  };
}
const RECEIPT_EVENT = "padin-order-receipt-updated";

async function fingerprint(value: string) {
  const result = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value)
  );

  return Array.from(
    new Uint8Array(result),
    (byte) => byte.toString(16).padStart(2, "0")
  ).join("");
}

export function getReceiptSnapshot(): string | null {
  try {
    return activeAccount ? sessionStorage.getItem(keys(activeAccount).receipt) : null;
  } catch {
    return null;
  }
}

export function getServerReceiptSnapshot(): string | null {
  return null;
}

export function subscribeReceipt(callback: () => void) {
  window.addEventListener(RECEIPT_EVENT, callback);
  window.addEventListener("storage", callback);

  return () => {
    window.removeEventListener(RECEIPT_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function parseReceipt(raw: string | null): OrderReceipt | null {
  if (!raw) return null;

  try {
    const value = JSON.parse(raw);

    if (
      typeof value.orderId !== "string" ||
      typeof value.requestId !== "string" ||
      !Number.isSafeInteger(value.queueNumber) ||
      value.queueNumber < 1 ||
      !Number.isSafeInteger(value.totalInSen) ||
      value.totalInSen < 1 ||
      typeof value.status !== "string" ||
      typeof value.orderDate !== "string"
    ) {
      return null;
    }

    return value;
  } catch {
    return null;
  }
}

export async function submitOrder(draft: OrderDraft, accountId: string): Promise<OrderReceipt> {
  if (activeAccount !== accountId) {
    throw new Error("Your account has changed. Return to checkout and try again.");
  }

  const { pending: PENDING_KEY, receipt: RECEIPT_KEY } = keys(accountId);
  const draftFingerprint = await fingerprint(JSON.stringify(draft));

  let requestId: string;

  // Persist the retry key BEFORE the first network request.
  // Do not store the customer's name or phone in this retry record.
  try {
    if (sessionStorage.getItem(RECEIPT_KEY)) {
      throw new Error("There is already an order in this session.");
    }

    const saved = sessionStorage.getItem(PENDING_KEY);

    if (saved) {
      const pending = JSON.parse(saved);

      if (
        typeof pending.requestId !== "string" ||
        typeof pending.fingerprint !== "string"
      ) {
        throw new Error("An earlier order could not be recovered.");
      }

      if (pending.fingerprint !== draftFingerprint) {
        throw new Error(
          "An earlier submission may be pending. Restore the original order details before retrying."
        );
      }

      requestId = pending.requestId;
    } else {
      requestId = crypto.randomUUID();

      sessionStorage.setItem(
        PENDING_KEY,
        JSON.stringify({
          requestId,
          fingerprint: draftFingerprint,
        })
      );
    }
  } catch (error) {
    if (error instanceof Error && (
      error.message.startsWith("An earlier") ||
      error.message.startsWith("There is already")
    )) throw error;

    throw new Error(
      "Order retry information could not be saved. Enable browser session storage before ordering."
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);

  try {
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      signal: controller.signal,
      body: JSON.stringify({ ...draft, requestId, accountId }),
    });

    const result = await response.json();

    if (!response.ok) {
      // Clear only on a definite rollback from the transaction.
      // Network failures and unknown errors retain the same retry key.
      const message = typeof result.error === "string"
        ? result.error
        : "Unable to confirm your order. Retry using the same details.";

      if (result.rejected === true) {
        sessionStorage.removeItem(PENDING_KEY);
        throw new OrderRejectedError(message);
      }

      throw new Error(message);
    }

    const receipt = parseReceipt(
      JSON.stringify({ ...result.order, requestId })
    );

    if (!receipt) {
      throw new Error("Unable to confirm your order. Retry using the same details.");
    }

    try {
      sessionStorage.setItem(RECEIPT_KEY, JSON.stringify(receipt));
      sessionStorage.removeItem(PENDING_KEY);
    } catch {
      // Keep the pending key if possible so retry returns the same order.
      throw new Error(
        "Your order may have been saved. Retry using the same details."
      );
    }

    window.dispatchEvent(new Event(RECEIPT_EVENT));

    if (activeAccount !== accountId) {
      throw new Error("Order saved. Switch back to the original account to view it.");
    }
    return receipt;
  } catch (error) {
    if (controller.signal.aborted || error instanceof TypeError || error instanceof SyntaxError) {
      throw new Error(
        "Order confirmation was interrupted. Retry using exactly the same order details."
      );
    }

    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export function clearFinishedOrder(orderId: string, status: string): boolean {
  if (!activeAccount || !["completed", "cancelled"].includes(status)) return false;
  const { pending: PENDING_KEY, receipt: RECEIPT_KEY } = keys(activeAccount);
  try {
    const receipt = parseReceipt(sessionStorage.getItem(RECEIPT_KEY));
    if (!receipt || receipt.orderId !== orderId) return false;
    const saved = sessionStorage.getItem(PENDING_KEY);
    if (saved) {
      const pending = JSON.parse(saved);
      if (pending.requestId !== receipt.requestId) return false;
      sessionStorage.removeItem(PENDING_KEY);
    }
    sessionStorage.removeItem(RECEIPT_KEY);
    window.dispatchEvent(new Event(RECEIPT_EVENT));
    return true;
  } catch {
    return false;
  }
}
