import { NextResponse } from "next/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { validateContact } from "@/lib/account-fields";

const MAX_BODY_BYTES = 16_384;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const headers = {
  "Cache-Control": "private, no-store",
};

function failure(message: string, status: number, rejected = false) {
  return NextResponse.json(
    { error: message, rejected },
    { status, headers }
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);

  return Array.from(
    new Uint8Array(digest),
    (byte) => byte.toString(16).padStart(2, "0")
  ).join("");
}

class PayloadTooLarge extends Error {}

async function readBody(request: Request): Promise<unknown> {
  const declaredLength = Number(request.headers.get("content-length") ?? 0);

  if (declaredLength > MAX_BODY_BYTES) {
    throw new PayloadTooLarge();
  }

  if (!request.body) throw new Error("Missing request body.");

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let content = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      size += value.byteLength;

      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new PayloadTooLarge();
      }

      content += decoder.decode(value, { stream: true });
    }

    content += decoder.decode();
    return JSON.parse(content);
  } finally {
    reader.releaseLock();
  }
}

function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(value + "T00:00:00Z");

  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}

function validateOrder(body: unknown) {
  if (!isRecord(body)) return null;

  const {
    requestId,
    accountId,
    customerName,
    customerPhone,
    orderDate,
    pickupMode,
    pickupTime,
    items,
  } = body;

  if (
    typeof requestId !== "string" ||
    !UUID_V4.test(requestId) ||
    typeof accountId !== "string" ||
    accountId.length !== 36 ||
    typeof customerName !== "string" ||
    customerName.trim().length < 2 ||
    customerName.trim().length > 100 ||
    typeof customerPhone !== "string" ||
    customerPhone.length > 20 ||
    !isValidDate(orderDate) ||
    (pickupMode !== "asap" && pickupMode !== "scheduled") ||
    !Array.isArray(items) ||
    items.length < 1 ||
    items.length > 20
  ) {
    return null;
  }

  const phone = customerPhone.replace(/[\s-]/g, "");

  if (!/^\+?\d{8,15}$/.test(phone)) return null;

  if (
    (pickupMode === "asap" && pickupTime !== null) ||
    (pickupMode === "scheduled" &&
      (typeof pickupTime !== "string" ||
        !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(pickupTime)))
  ) {
    return null;
  }

  const normalizedItems: {
    slug: string;
    quantity: number;
    less_ice: boolean;
    less_sweet: boolean;
    expected_price_in_sen: number;
  }[] = [];

  let totalQuantity = 0;

  for (const item of items) {
    if (
      !isRecord(item) ||
      typeof item.slug !== "string" ||
      item.slug.length < 1 ||
      item.slug.length > 120 ||
      typeof item.quantity !== "number" ||
      !Number.isSafeInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 50 ||
      typeof item.lessIce !== "boolean" ||
      typeof item.lessSweet !== "boolean" ||
      typeof item.expectedPriceInSen !== "number" ||
      !Number.isSafeInteger(item.expectedPriceInSen) ||
      item.expectedPriceInSen < 1 ||
      item.expectedPriceInSen > 2147483647
    ) {
      return null;
    }

    totalQuantity += item.quantity;

    normalizedItems.push({
      slug: item.slug,
      quantity: item.quantity,
      less_ice: item.lessIce,
      less_sweet: item.lessSweet,
      expected_price_in_sen: item.expectedPriceInSen,
    });
  }

  if (totalQuantity > 100) return null;

  return {
    requestId: requestId.toLowerCase(),
    accountId,
    customerName: customerName.trim(),
    customerPhone: phone,
    orderDate,
    pickupMode,
    pickupTime: pickupMode === "scheduled" ? pickupTime as string : null,
    items: normalizedItems,
  };
}

const orderErrors: Record<string, { message: string; status: number }> = {
  STORE_PAUSED: { message: "The stall has temporarily paused orders.", status: 409 },
  STORE_CLOSED: { message: "The stall is currently closed.", status: 409 },
  INVALID_ORDER_DATE: { message: "Please select today's pickup date.", status: 409 },
  INVALID_PICKUP_TIME: { message: "Please select a valid pickup time.", status: 409 },
  INVALID_PICKUP_MODE: { message: "Invalid pickup option.", status: 400 },
  INVALID_CUSTOMER_NAME: { message: "Please enter a valid name.", status: 400 },
  INVALID_PHONE_NUMBER: { message: "Please enter a valid phone number.", status: 400 },
  INVALID_CART: { message: "Please review your cart.", status: 400 },
  INVALID_CART_SIZE: { message: "Your order contains too many cart items.", status: 400 },
  INVALID_CART_ITEM: { message: "Please review your cart items.", status: 400 },
  INVALID_QUANTITY: { message: "One or more quantities are invalid.", status: 400 },
  ORDER_QUANTITY_LIMIT: { message: "Your order exceeds the maximum quantity.", status: 400 },
  INVALID_ORDER_TOTAL: { message: "Invalid order total.", status: 400 },
  PRODUCT_UNAVAILABLE: { message: "Some drinks are no longer available. Please review your cart.", status: 409 },
  PRICE_CHANGED: { message: "Product prices have changed. Please review your cart.", status: 409 },
};

export async function POST(request: Request) {
  const origin = request.headers.get("origin");

  if (origin && origin !== new URL(request.url).origin) {
    return failure("Request origin is not allowed.", 403);
  }

  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure("Expected a JSON request.", 415);
  }

  let body: unknown;

  try {
    body = await readBody(request);
  } catch (error) {
    if (error instanceof PayloadTooLarge) {
      return failure("Order request is too large.", 413);
    }

    return failure("Invalid order request.", 400);
  }

  const input = validateOrder(body);

  if (!input) {
    return failure("Please check your order details and quantities.", 400, true);
  }

  try {
    // Resolve account identity from a verified session, never from request JSON.
    const authClient = await createClient();
    const { data: { user }, error: authError } = await authClient.auth.getUser();

    if (authError || !user) {
      return failure("Please sign in before ordering.", 401);
    }

    const { requestId, accountId, ...details } = input;

    // accountId is a client-side consistency check, never the identity authority.
    if (accountId !== user.id) {
      return failure("Your account has changed. Return to checkout and try again.", 409);
    }

    const { data: profile, error: profileError } = await authClient
      .from("profiles")
      .select("role,display_name,phone")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return failure("Unable to verify your customer profile.", 503);
    }
    if (profile.role !== "customer") {
      return failure("Please use a customer account to order.", 403);
    }
    const contact = validateContact(profile.display_name, profile.phone);
    if (!contact) {
      return failure("Complete your account profile before ordering.", 409);
    }
    if (input.customerName !== contact.displayName || input.customerPhone !== contact.phone) {
      return failure("Your profile has changed. Refresh checkout before ordering.", 409);
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secret = process.env.SUPABASE_SECRET_KEY;

    if (!url || !secret) {
      return failure("Order service is not configured.", 503);
    }

    // The privileged key is only used inside this server route.
    const service = createServiceClient(url, secret, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: (input, options) => fetch(input, {
          ...options,
          cache: "no-store",
        }),
      },
    });

    // Keep the original transaction fingerprint format; the verified account
    // is checked independently by create_order on idempotent retries.

    const [requestHash, fingerprint] = await Promise.all([
      sha256(requestId),
      sha256(JSON.stringify(details)),
    ]);

    const { data, error } = await service.rpc("create_order", {
      p_customer_id: user.id,
      p_customer_name: contact.displayName,
      p_customer_phone: contact.phone,
      p_order_date: details.orderDate,
      p_pickup_mode: details.pickupMode,
      p_pickup_time: details.pickupTime,
      p_items: details.items,
      p_request_hash: requestHash,
      p_request_fingerprint: fingerprint,
    });

    if (error) {
      if (error.message === "REQUEST_CONFLICT") {
        return failure("This request conflicts with an earlier order. Do not create a duplicate order.", 409);
      }

      if (Object.hasOwn(orderErrors, error.message)) {
        const known = orderErrors[error.message];
        // This exception was raised inside the transaction; no new order committed.
        return failure(known.message, known.status, true);
      }

      console.error("Order transaction failed:", error.code);
      return failure("Unable to confirm the order. Retry using the same details.", 503);
    }

    if (
      !isRecord(data) ||
      typeof data.orderId !== "string" ||
      typeof data.queueNumber !== "number" ||
      !Number.isSafeInteger(data.queueNumber) ||
      typeof data.totalInSen !== "number" ||
      !Number.isSafeInteger(data.totalInSen) ||
      typeof data.status !== "string" ||
      typeof data.orderDate !== "string"
    ) {
      return failure("Unable to confirm the order. Retry using the same details.", 503);
    }

    // The function returns an existing receipt for identical retries.
    return NextResponse.json({ order: data }, { headers });
  } catch {
    return failure("Unable to confirm the order. Retry using the same details.", 503);
  }
}
