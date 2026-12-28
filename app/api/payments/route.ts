import { after, NextResponse } from "next/server";
import { notifyAdminsOfReceipt } from "@/lib/notify-admins";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getMalaysiaDateTime } from "@/lib/store-hours";

const MAX_BYTES = 3 * 1024 * 1024;
const BUCKET = "payment-receipts";
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const headers = { "Cache-Control": "private, no-store" };

type OrderInfo = {
  orderId: string;
  queueNumber: number;
  totalInSen: number;
  status: string;
  orderDate: string;
  isTest: boolean;
};

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers });
}

function paymentMode(): "test" | "live" | "disabled" {
  if (
    process.env.NODE_ENV === "development" &&
    process.env.PAYMENT_TEST_MODE === "true"
  ) {
    return "test";
  }

  if (
    process.env.PAYMENT_LIVE_ENABLED === "true" &&
    process.env.PAYMENT_MERCHANT_NAME?.trim()
  ) {
    return "live";
  }

  return "disabled";
}

function allowedOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}

async function sha256(value: ArrayBuffer) {
  const digest = await crypto.subtle.digest("SHA-256", value);

  return Array.from(
    new Uint8Array(digest),
    (byte) => byte.toString(16).padStart(2, "0")
  ).join("");
}

function isOrderInfo(value: unknown): value is OrderInfo {
  if (typeof value !== "object" || !value) return false;
  const order = value as Record<string, unknown>;

  return (
    typeof order.orderId === "string" &&
    typeof order.queueNumber === "number" &&
    Number.isSafeInteger(order.queueNumber) &&
    order.queueNumber > 0 &&
    typeof order.totalInSen === "number" &&
    Number.isSafeInteger(order.totalInSen) &&
    order.totalInSen > 0 &&
    typeof order.status === "string" &&
    typeof order.orderDate === "string" &&
    typeof order.isTest === "boolean"
  );
}

async function paymentContext(request: Request) {
  if (!allowedOrigin(request)) {
    return fail("Request origin is not allowed.", 403);
  }

  const orderId = request.headers.get("x-order-id");
  if (!orderId || !UUID_V4.test(orderId)) {
    return fail("Order not found.", 404);
  }

  const auth = await createClient();
  const { data: { user }, error: authError } = await auth.auth.getUser();
  if (authError || !user) {
    return fail("Please sign in to view your order.", 401);
  }

  const { data: profile, error: profileError } = await auth
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) return fail("Unable to verify your account.", 503);
  if (profile.role !== "customer") return fail("Order not found.", 404);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secret) return fail("Payment service is unavailable.", 503);

  const service = createServiceClient(url, secret, {
    auth: {
      persistSession: false,
      detectSessionInUrl: false,
      autoRefreshToken: false,
    },
    global: {
      fetch: (input, options) => fetch(input, { ...options, cache: "no-store" }),
    },
  });

  // The secret client bypasses RLS, so both ID and verified owner are
  // required in the lookup. Never trust client-supplied owner IDs or hashes.
  // The existing transaction RPC checks the same owner and hash again.
  const { data: owned, error: lookupError } = await service
    .from("orders")
    .select("request_hash")
    .eq("id", orderId.toLowerCase())
    .eq("customer_id", user.id)
    .maybeSingle();

  if (lookupError) {
    console.error("Owned order lookup failed:", lookupError.code);
    return fail("Unable to load payment details.", 503);
  }
  if (!owned || typeof owned.request_hash !== "string" ||
      !/^[0-9a-f]{64}$/.test(owned.request_hash)) {
    return fail("Order not found.", 404);
  }

  const args = {
    p_order_id: orderId.toLowerCase(),
    p_request_hash: owned.request_hash,
    p_customer_id: user.id,
  };

  const { data, error } = await service.rpc("get_payment_order", args);

  if (error) {
    if (error.message === "ORDER_NOT_FOUND") {
      return fail("Order not found.", 404);
    }

    console.error("Payment lookup failed:", error.code);
    return fail("Unable to load payment details.", 503);
  }

  if (!isOrderInfo(data)) return fail("Unable to load payment details.", 503);

  return { service, args, order: data };
}

export async function GET(request: Request) {
  try {
    const context = await paymentContext(request);
    if (context instanceof NextResponse) return context;

    const mode = context.order.isTest && paymentMode() !== "test"
      ? "disabled"
      : paymentMode();

    const pickupDatePassed = context.order.orderDate < getMalaysiaDateTime().date;

    return NextResponse.json({
      order: context.order,
      pickupDatePassed,
      mode,
      merchantName: mode === "live" ? process.env.PAYMENT_MERCHANT_NAME!.trim() : null,
      qrPath: mode === "live" && !pickupDatePassed ? "/duitnow-qr.png" : null,
    }, { headers });
  } catch {
    return fail("Unable to load payment details.", 503);
  }
}

class UploadTooLarge extends Error {}

async function readImage(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) {
    throw new UploadTooLarge();
  }

  if (!request.body) throw new Error("Missing image.");

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      size += value.byteLength;

      if (size > MAX_BYTES) {
        await reader.cancel();
        throw new UploadTooLarge();
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(size);
  let offset = 0;

  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }

  return bytes;
}

function detectMime(bytes: Uint8Array) {
  const png = [137, 80, 78, 71, 13, 10, 26, 10];
  const pngEnd = [0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130];

  if (
    bytes.length >= 45 &&
    png.every((value, index) => bytes[index] === value) &&
    pngEnd.every((value, index) =>
      bytes[bytes.length - pngEnd.length + index] === value
    )
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 16 &&
    bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 &&
    bytes[bytes.length - 2] === 255 && bytes[bytes.length - 1] === 217
  ) {
    return "image/jpeg";
  }

  return null;
}

export async function POST(request: Request) {
  try {
    const mode = paymentMode();

    if (mode === "disabled") {
      return fail("Receipt submission is not enabled.", 503);
    }

    const mime = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();

    if (mime !== "image/png" && mime !== "image/jpeg") {
      return fail("Please upload a JPG or PNG image.", 415);
    }

    const context = await paymentContext(request);
    if (context instanceof NextResponse) return context;

    const { service, args, order } = context;

    if (order.isTest && mode !== "test") {
      return fail("This is a development test order.", 409);
    }

    if (!["awaiting_payment", "payment_rejected", "payment_submitted"].includes(order.status)) {
      return fail("Receipt submission is not available for this order.", 409);
    }

    let bytes: Awaited<ReturnType<typeof readImage>>;

    try {
      bytes = await readImage(request);
    } catch (error) {
      if (error instanceof UploadTooLarge) {
        return fail("Receipt must not exceed 3 MB.", 413);
      }

      return fail("Unable to read the uploaded image.", 400);
    }

    if (detectMime(bytes) !== mime) {
      return fail("The uploaded file does not match a supported image format.", 415);
    }

    const hash = await sha256(bytes.buffer);
    const extension = mime === "image/png" ? "png" : "jpg";
    const path = order.orderId + "/" + hash + "." + extension;

    // The same bytes use the same private path on retries.
    // If this order is already submitted, only the RPC checks for an
    // existing matching receipt. A second file is not uploaded.
    if (order.status !== "payment_submitted") {
      const { error } = await service.storage.from(BUCKET).upload(
        path,
        bytes.buffer,
        {
          contentType: mime,
          cacheControl: "0",
          upsert: true,
        }
      );

      if (error) {
        console.error("Receipt storage failed:", error.name);
        return fail("Unable to upload the receipt. Please try again.", 503);
      }
    }

    const { data, error } = await service.rpc("submit_payment_receipt", {
      ...args,
      p_content_hash: hash,
      p_mime_type: mime,
      p_size_bytes: bytes.byteLength,
      p_is_test: mode === "test",
    });

    if (error) {
      if (error.message === "ORDER_NOT_FOUND") {
        return fail("Order not found.", 404);
      }

      if (error.message === "RECEIPT_ALREADY_USED" || error.code === "23505") {
        return fail("This receipt was already used or another submission is pending.", 409);
      }

      if (["PAYMENT_SUBMISSION_NOT_ALLOWED", "TEST_ORDER", "TEST_MODE_CONFLICT"].includes(error.message)) {
        return fail("This order cannot accept another receipt at this time.", 409);
      }

      // Do not delete an object on an ambiguous failure: another concurrent
      // request might already have recorded it. Orphan cleanup is a later task.
      console.error("Receipt recording failed:", error.code);
      return fail("Unable to confirm receipt submission. Retry using the same image.", 503);
    }

    // Dispatch after the response so external push services cannot delay
    // or invalidate receipt submission. The database claim prevents duplicates.
    const receiptId = data?.receiptId;
    if (
      typeof receiptId === "string" &&
      UUID_V4.test(receiptId) &&
      data?.receiptStatus === "submitted" &&
      data?.orderStatus === "payment_submitted"
    ) {
      try {
        after(async () => {
          try {
            await notifyAdminsOfReceipt(service, receiptId);
          } catch {
            console.error("Receipt notification processing failed.");
          }
        });
      } catch {
        console.error("Unable to schedule receipt notification.");
      }
    }

    return NextResponse.json({ receipt: data }, { headers });
  } catch {
    return fail("Unable to confirm receipt submission. Retry using the same image.", 503);
  }
}
