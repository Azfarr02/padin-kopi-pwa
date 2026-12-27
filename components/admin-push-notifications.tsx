"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function decodeKey(key: string): Uint8Array<ArrayBuffer> {
  const base64 = key.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

async function pushRequest(body: Record<string, unknown>) {
  const response = await fetch("/api/admin/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Notification request failed.");
  return data as { registered?: boolean; accepted?: boolean };
}

export default function AdminPushNotifications() {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [availability, setAvailability] = useState<"checking" | "unsupported" | "ready" | "waiting">("checking");
  const [registered, setRegistered] = useState(false);
  const [hasDevice, setHasDevice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      if (!window.isSecureContext ||
          !("serviceWorker" in navigator) ||
          !("PushManager" in window) ||
          !("Notification" in window)) {
        if (!cancelled) setAvailability("unsupported");
        return;
      }

      if (!cancelled) setAvailability("waiting");
      try {
        const worker = await navigator.serviceWorker.ready;
        if (cancelled) return;
        const sub = await worker.pushManager.getSubscription();
        if (cancelled) return;
        setRegistration(worker);
        setHasDevice(Boolean(sub));
        setAvailability("ready");

        if (sub && Notification.permission === "granted") {
          const result = await pushRequest({ action: "status", endpoint: sub.endpoint });
          if (!cancelled) setRegistered(Boolean(result.registered));
        }
      } catch {
        if (!cancelled) setError("Unable to check notification settings.");
      }
    }

    void initialize();
    return () => { cancelled = true; };
  }, []);

  async function enable() {
    if (!registration || busy || !PUBLIC_KEY) return;
    setBusy(true);
    setError("");
    setMessage("");

    try {
      // Must be called from an explicit user gesture.
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setError("Allow notifications in your device settings, then try again.");
        return;
      }

      const existing = await registration.pushManager.getSubscription();
      const subscription = existing ?? await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeKey(PUBLIC_KEY),
      });
      setHasDevice(true);

      await pushRequest({ action: "subscribe", subscription: subscription.toJSON() });
      setRegistered(true);
      setMessage("Notifications enabled on this device.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to enable notifications.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    if (!registration || busy) return;
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await pushRequest({ action: "unsubscribe", endpoint: subscription.endpoint });
        setRegistered(false);
        if (!await subscription.unsubscribe()) {
          // The database entry is already removed, so sends are disabled.
          setMessage("Device removed from the server. Browser permission is unchanged.");
          return;
        }
      }
      setRegistered(false);
      setHasDevice(false);
      setMessage("Notifications disabled on this device.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to disable notifications.");
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    if (!registration || busy || !registered) return;
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        setRegistered(false);
        setHasDevice(false);
        throw new Error("Enable notifications first.");
      }
      await pushRequest({ action: "test", endpoint: subscription.endpoint });
      setMessage("Test sent to the push service. Check your device notifications.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to send test.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-5 rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-3">
        {registered ? <Bell className="h-5 w-5 text-primary" /> : <BellOff className="h-5 w-5 text-muted-foreground" />}
        <h2 className="font-semibold">Device notifications</h2>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {availability === "unsupported"
          ? "Use HTTPS and a supported browser. On iPhone, open the installed home-screen app."
          : availability === "waiting" || availability === "checking"
            ? "Waiting for the service worker. Test using a production build."
            : registered ? "Notifications enabled on this device." : "Enable notifications to receive new-order alerts."}
      </p>
      {!PUBLIC_KEY && <p className="mt-2 text-sm text-muted-foreground">VAPID public key is missing.</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        {!registered && (
          <button type="button" onClick={() => void enable()}
            disabled={busy || availability !== "ready" || !PUBLIC_KEY}
            className="min-h-11 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
            Enable notifications
          </button>
        )}
        {registered && (
          <button type="button" onClick={() => void test()} disabled={busy}
            className="min-h-11 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
            Send test
          </button>
        )}
        {hasDevice && (
          <button type="button" onClick={() => void disable()} disabled={busy}
            className="min-h-11 rounded-lg border border-border px-4 py-2 text-sm font-medium disabled:opacity-50">
            Disable
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      {message && <p role="status" className="mt-3 text-sm text-muted-foreground">{message}</p>}
    </section>
  );
}
