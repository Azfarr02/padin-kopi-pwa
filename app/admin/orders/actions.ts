"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type ActionState = { error: string; success: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(error: string): ActionState {
  return { error, success: "" };
}

function amountInSen(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !/^\d{1,10}(\.\d{1,2})?$/.test(value.trim())) {
    return null;
  }

  const [ringgit, fractional = ""] = value.trim().split(".");
  const total = Number(ringgit) * 100 + Number(fractional.padEnd(2, "0"));
  return Number.isSafeInteger(total) && total > 0 ? total : null;
}

function errorMessage(error: { code?: string; message: string }) {
  if (error.code === "23505") {
    return "This bank transaction reference has already been used.";
  }

  switch (error.message) {
    case "ACCESS_DENIED": return "Access denied.";
    case "AMOUNT_MISMATCH": return "The gross transaction amount does not match the order total.";
    case "INVALID_BANK_REFERENCE": return "Enter a valid bank transaction reference.";
    case "INVALID_REJECTION_REASON": return "Enter a reason (3–300 characters).";
    case "ORDER_STATUS_CHANGED": return "The order was already updated. Please refresh.";
    case "PAYMENT_NOT_VERIFIED": return "Verify payment before preparing this order.";
    case "ORDER_NOT_FOUND":
    case "RECEIPT_NOT_FOUND": return "The order or receipt could not be found.";
    case "INVALID_STATUS_TRANSITION": return "That order status change is not allowed.";
    default: return "Unable to update this order. Please try again.";
  }
}

export async function reviewPayment(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const receiptId = String(formData.get("receiptId") ?? "");
  const decision = String(formData.get("decision") ?? "");

  if (!UUID.test(receiptId) || !["verify", "reject"].includes(decision)) {
    return fail("Invalid payment action.");
  }

  const verifying = decision === "verify";
  const amount = verifying ? amountInSen(formData.get("receivedAmount")) : null;

  if (verifying && (amount === null || formData.get("bankChecked") !== "yes")) {
    return fail("Enter the amount and confirm that you checked the transaction.");
  }

  const reference = verifying ? String(formData.get("bankReference") ?? "").trim() : null;
  const rejectionReason = verifying ? null : String(formData.get("reason") ?? "").trim();

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) return fail("Please sign in first.");

  const { error } = await supabase.rpc("review_order_payment", {
    p_receipt_id: receiptId,
    p_decision: decision,
    p_bank_reference: reference,
    p_received_amount_in_sen: amount,
    p_rejection_reason: rejectionReason,
  });

  if (error) return fail(errorMessage(error));

  revalidatePath("/admin/orders");

  return {
    error: "",
    success: verifying ? "Payment review recorded." : "Payment rejected. The customer can submit a new receipt.",
  };
}

export async function advanceOrder(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const orderId = String(formData.get("orderId") ?? "");
  const expected = String(formData.get("expectedStatus") ?? "");
  const next = String(formData.get("nextStatus") ?? "");

  if (!UUID.test(orderId) || !["confirmed", "preparing", "ready"].includes(expected) ||
      !["preparing", "ready", "completed"].includes(next)) {
    return fail("Invalid order status.");
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) return fail("Please sign in first.");

  const { error } = await supabase.rpc("advance_order_status", {
    p_order_id: orderId,
    p_expected_status: expected,
    p_next_status: next,
  });

  if (error) return fail(errorMessage(error));

  revalidatePath("/admin/orders");
  return { error: "", success: "Order status updated." };
}
