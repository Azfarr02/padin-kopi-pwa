import "server-only";
import * as webpush from "web-push";

export type StoredPushSubscription = {
  endpoint: string;
  p256dh: string;
  auth_key: string;
};

export type PushKind = "test" | "payment_submitted" | "test_payment";

export function validPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 1800) return false;

  try {
    const url = new URL(value);

    // Only supported browser push services, never arbitrary URLs.
    return (
      url.protocol === "https:" &&
      !url.username && !url.password && !url.port && !url.hash &&
      url.pathname.length > 1 &&
      (
        url.hostname === "fcm.googleapis.com" ||
        url.hostname === "updates.push.services.mozilla.com" ||
        url.hostname.endsWith(".push.apple.com")
      )
    );
  } catch {
    return false;
  }
}

export function readPushSubscription(value: unknown): StoredPushSubscription | null {
  if (!value || typeof value !== "object") return null;
  const sub = value as Record<string, unknown>;
  if (!validPushEndpoint(sub.endpoint)) return null;
  if (!sub.keys || typeof sub.keys !== "object") return null;
  const keys = sub.keys as Record<string, unknown>;

  if (
    typeof keys.p256dh !== "string" ||
    !/^[A-Za-z0-9_-]{87}$/.test(keys.p256dh) ||
    typeof keys.auth !== "string" ||
    !/^[A-Za-z0-9_-]{22}$/.test(keys.auth)
  ) return null;

  const publicKey = Buffer.from(keys.p256dh, "base64url");
  if (publicKey.length !== 65 || publicKey[0] !== 4 ||
      Buffer.from(keys.auth, "base64url").length !== 16) return null;

  return { endpoint: sub.endpoint, p256dh: keys.p256dh, auth_key: keys.auth };
}

export function pushConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
    process.env.VAPID_PRIVATE_KEY &&
    process.env.VAPID_SUBJECT
  );
}

export async function sendAdminPush(subscription: StoredPushSubscription, kind: PushKind) {
  if (!validPushEndpoint(subscription.endpoint) || !pushConfigured()) {
    throw new Error("Push unavailable.");
  }

  // No names, receipt images, tokens or payment amounts in lock-screen alerts.
  await webpush.sendNotification(
    {
      endpoint: subscription.endpoint,
      keys: { p256dh: subscription.p256dh, auth: subscription.auth_key },
    },
    JSON.stringify({ kind }),
    {
      TTL: 300,
      urgency: "high",
      timeout: 5000,
      vapidDetails: {
        subject: process.env.VAPID_SUBJECT!,
        publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
        privateKey: process.env.VAPID_PRIVATE_KEY!,
      },
    }
  );
}

export function expiredPush(error: unknown) {
  if (typeof error !== "object" || !error || !("statusCode" in error)) return false;
  return error.statusCode === 404 || error.statusCode === 410;
}
