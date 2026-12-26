"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellRing, RefreshCw } from "lucide-react";
import { useOrderRealtime, type OrderSignal } from "@/hooks/use-order-realtime";

export default function AdminOrderRefresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [newLivePayment, setNewLivePayment] = useState(false);
  const [newTestPayment, setNewTestPayment] = useState(false);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleRefresh = useCallback(() => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);

    // Collapse bursts of database events into one refresh.
    refreshTimer.current = setTimeout(() => {
      refreshTimer.current = null;
      if (document.visibilityState === "visible") {
        startTransition(() => router.refresh());
      }
    }, 350);
  }, [router, startTransition]);

  const onOrderChange = useCallback((signal: OrderSignal | null) => {
    if (signal?.newPayment) {
      if (signal.isTest) setNewTestPayment(true);
      else setNewLivePayment(true);
    }
    scheduleRefresh();
  }, [scheduleRefresh]);

  const live = useOrderRealtime("admin", onOrderChange);

  useEffect(() => {
    const timer = setInterval(scheduleRefresh, live ? 60000 : 15000);
    window.addEventListener("focus", scheduleRefresh);
    document.addEventListener("visibilitychange", scheduleRefresh);

    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", scheduleRefresh);
      document.removeEventListener("visibilitychange", scheduleRefresh);
    };
  }, [live, scheduleRefresh]);

  useEffect(() => {
    return () => {
      if (refreshTimer.current) {
        clearTimeout(refreshTimer.current);
        refreshTimer.current = null;
      }
    };
  }, []);

  return (
    <div className="flex min-w-0 flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
          <span className={"h-2 w-2 rounded-full " + (live ? "bg-green-600" : "bg-amber-500")} />
          {live ? "Live updates" : "Automatic refresh"}
        </span>

        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setNewLivePayment(false);
            setNewTestPayment(false);
            if (refreshTimer.current) {
              clearTimeout(refreshTimer.current);
              refreshTimer.current = null;
            }
            startTransition(() => router.refresh());
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-medium disabled:opacity-50"
        >
          <RefreshCw className={"h-4 w-4 " + (pending ? "motion-safe:animate-spin" : "")} />
          {pending ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {(newLivePayment || newTestPayment) && (
        <div role="status" className="flex items-start gap-2 rounded-lg bg-green-100 p-3 text-sm text-green-900">
          <BellRing className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            {newLivePayment && <p className="font-semibold">New payment to verify.</p>}
            {newTestPayment && <p>New test receipt submitted.</p>}
            <p className="mt-1 text-xs">Refresh to acknowledge.</p>
          </div>
        </div>
      )}
    </div>
  );
}
