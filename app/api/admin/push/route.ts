import { NextResponse } from "next/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import {
  expiredPush,
  pushConfigured,
  readPushSubscription,
  sendAdminPush,
  validPushEndpoint,
} from "@/lib/admin-push";

const headers = { "Cache-Control": "private, no-store" };

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers });
}

export async function POST(request: Request) {
  try {
    // Only same-origin browser requests may modify a device subscription.
    if (request.headers.get("origin") !== new URL(request.url).origin) {
      return json({ error: "Request origin not allowed." }, 403);
    }

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return json({ error: "Please sign in." }, 401);

    const { data: profile, error: roleError } = await supabase
      .from("profiles").select("role").eq("id", user.id).single();
    if (roleError || profile?.role !== "admin") {
      return json({ error: "Admin access required." }, 403);
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!url || !secret) return json({ error: "Notification service unavailable." }, 503);

    const service = createServiceClient(url, secret, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (input, options) => fetch(input, { ...options, cache: "no-store" }) },
    });

    const raw = await request.text();
    if (raw.length > 4096) return json({ error: "Request too large." }, 413);

    let body: Record<string, unknown>;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return json({ error: "Invalid request." }, 400);
      }
      body = parsed;
    } catch {
      return json({ error: "Invalid request." }, 400);
    }

    if (body.action === "subscribe") {
      if (!pushConfigured()) return json({ error: "Push configuration missing." }, 503);
      const subscription = readPushSubscription(body.subscription);
      if (!subscription) return json({ error: "Unsupported or invalid subscription." }, 400);

      const { error } = await service.from("admin_push_subscriptions")
        .upsert({ ...subscription, admin_id: user.id }, { onConflict: "endpoint" });

      return error
        ? json({ error: "Unable to save this device." }, 503)
        : json({ registered: true });
    }

    if (!validPushEndpoint(body.endpoint)) {
      return json({ error: "Invalid device endpoint." }, 400);
    }

    const endpoint = body.endpoint;

    if (body.action === "status") {
      const { data, error } = await service.from("admin_push_subscriptions")
        .select("admin_id").eq("endpoint", endpoint).eq("admin_id", user.id).maybeSingle();

      return error
        ? json({ error: "Unable to check this device." }, 503)
        : json({ registered: Boolean(data) });
    }

    if (body.action === "unsubscribe") {
      const { error } = await service.from("admin_push_subscriptions")
        .delete().eq("endpoint", endpoint).eq("admin_id", user.id);

      return error
        ? json({ error: "Unable to remove this device." }, 503)
        : json({ registered: false });
    }

    if (body.action === "test") {
      if (!pushConfigured()) return json({ error: "Push configuration missing." }, 503);

      // Atomic per-device rate limit: at most one request per minute.
      const now = new Date();
      const cutoff = new Date(now.getTime() - 60000).toISOString();
      const { data, error } = await service.from("admin_push_subscriptions")
        .update({ last_test_at: now.toISOString() })
        .eq("endpoint", endpoint).eq("admin_id", user.id)
        .lte("last_test_at", cutoff)
        .select("endpoint,p256dh,auth_key").maybeSingle();

      if (error) return json({ error: "Unable to prepare test notification." }, 503);
      if (!data) return json({ error: "Enable notifications first, or wait one minute before retrying." }, 429);

      try {
        await sendAdminPush(data, "test");
      } catch (error) {
        if (expiredPush(error)) {
          await service.from("admin_push_subscriptions")
            .delete().eq("endpoint", endpoint).eq("admin_id", user.id);
          return json({ error: "Device subscription expired. Disable and enable notifications again." }, 410);
        }
        return json({ error: "Unable to send the test notification." }, 502);
      }

      return json({ accepted: true });
    }

    return json({ error: "Unknown action." }, 400);
  } catch {
    return json({ error: "Notification service unavailable." }, 503);
  }
}
