"use client";

import { useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export type OrderSignal = {
  newPayment: boolean;
  isTest: boolean;
};

export function useOrderRealtime(
  scope: "admin" | "customer",
  onChange: (signal: OrderSignal | null) => void,
  enabled = true
) {
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    let disposed = false;
    let channel: RealtimeChannel | null = null;
    let client: ReturnType<typeof createBrowserSupabaseClient> | null = null;

    async function connect() {
      try {
        const supabase = createBrowserSupabaseClient();
        client = supabase;

        // The token is used only to authenticate the WebSocket.
        // The database policies decide which topics this user may join.
        const { data: { session }, error } = await supabase.auth.getSession();

        if (disposed) return;

        if (error || !session) {
          setLive(false);
          return;
        }

        await supabase.realtime.setAuth();

        if (disposed) return;

        const topic = scope === "admin"
          ? "padin:admin:orders"
          : "padin:customer:" + session.user.id;

        channel = supabase.channel(topic, { config: { private: true } })
          .on("broadcast", { event: "order_changed" }, ({ payload }) => {
            if (disposed) return;

            onChange({
              newPayment: payload?.newPayment === true,
              isTest: payload?.isTest === true,
            });
          })
          .subscribe((status) => {
            if (disposed) return;

            if (status === "SUBSCRIBED") {
              setLive(true);
              // Refresh on first connect and reconnect; broadcasts are not a durable queue.
              onChange(null);
            } else if (
              status === "CHANNEL_ERROR" ||
              status === "TIMED_OUT" ||
              status === "CLOSED"
            ) {
              setLive(false);
            }
          });
      } catch {
        if (!disposed) setLive(false);
      }
    }

    void connect();

    return () => {
      disposed = true;
      if (client && channel) void client.removeChannel(channel);
    };
  }, [scope, onChange, enabled]);

  return enabled && live;
}
