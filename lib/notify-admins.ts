import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  expiredPush,
  pushConfigured,
  sendAdminPush,
  type StoredPushSubscription,
} from "@/lib/admin-push";

type Device = StoredPushSubscription & { admin_id: string };
type State = "finished" | "no_devices" | "unconfigured" | "failed";

async function finishAttempt(
  service: SupabaseClient,
  receiptId: string,
  state: State,
  accepted = 0,
  failed = 0
) {
  const { error } = await service.from("receipt_push_attempts").update({
    state,
    accepted_count: accepted,
    failed_count: failed,
    finished_at: new Date().toISOString(),
  }).eq("receipt_id", receiptId);

  if (error) console.error("Unable to update push attempt:", error.code);
}

export async function notifyAdminsOfReceipt(
  service: SupabaseClient,
  receiptId: string
) {
  // The caller runs only after the receipt RPC has succeeded. Check its current
  // status again in case an admin has already reviewed the receipt.
  const { data: receipt, error: receiptError } = await service
    .from("payment_receipts")
    .select("id,status,is_test")
    .eq("id", receiptId)
    .maybeSingle();

  if (receiptError) {
    console.error("Unable to read receipt for notification:", receiptError.code);
    return;
  }
  if (!receipt || receipt.status !== "submitted") return;

  // The primary key claims this receipt once, including concurrent retries.
  // This implementation intentionally makes a single best-effort dispatch.
  const { error: claimError } = await service
    .from("receipt_push_attempts")
    .insert({ receipt_id: receiptId });

  if (claimError) {
    if (claimError.code !== "23505") {
      console.error("Unable to claim push attempt:", claimError.code);
    }
    return;
  }

  try {
    if (!pushConfigured()) {
      await finishAttempt(service, receiptId, "unconfigured");
      return;
    }

    // One joined query, restricted to users who are currently administrators.
    // Cap fan-out for the single-outlet deployment.
    const { data, error } = await service
      .from("admin_push_subscriptions")
      .select("endpoint,p256dh,auth_key,admin_id,profiles!inner(role)")
      .eq("profiles.role", "admin")
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      console.error("Unable to list admin devices:", error.code);
      await finishAttempt(service, receiptId, "failed");
      return;
    }

    const devices = (data ?? []) as unknown as Device[];
    if (devices.length === 0) {
      await finishAttempt(service, receiptId, "no_devices");
      return;
    }

    const kind = receipt.is_test ? "test_payment" : "payment_submitted";
    const results = await Promise.allSettled(devices.map(async (device) => {
      try {
        await sendAdminPush(device, kind);
      } catch (error) {
        if (expiredPush(error)) {
          // Avoid deleting a newly refreshed subscription with different keys.
          await service.from("admin_push_subscriptions").delete()
            .eq("endpoint", device.endpoint)
            .eq("admin_id", device.admin_id)
            .eq("p256dh", device.p256dh)
            .eq("auth_key", device.auth_key);
        }
        throw error;
      }
    }));

    const accepted = results.filter((result) => result.status === "fulfilled").length;
    const failed = results.length - accepted;
    await finishAttempt(service, receiptId, accepted > 0 ? "finished" : "failed", accepted, failed);
  } catch {
    // An alert failure is independent of the already-recorded receipt.
    await finishAttempt(service, receiptId, "failed");
  }
}
