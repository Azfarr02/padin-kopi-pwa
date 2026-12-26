import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";
import {
  isStoreOpen,
  getMalaysiaDateTime,
  getAvailablePickupSlots,
} from "@/lib/store-hours";

const headers = {
  "Cache-Control": "no-store",
};

export async function GET() {
  try {
    const supabase = createPublicClient();

    const { data, error } = await supabase
      .from("store_settings")
      .select("accepting_orders")
      .eq("id", 1)
      .single();

    if (error || !data) {
      throw new Error("Unable to load store settings.");
    }

    const now = new Date();
    const withinOperatingHours = isStoreOpen(now);

    const status = !withinOperatingHours
      ? "closed"
      : data.accepting_orders
        ? "open"
        : "paused";

    return NextResponse.json(
      {
        status,
        date: getMalaysiaDateTime(now).date,
        slots:
          status === "open"
            ? getAvailablePickupSlots(now)
            : [],
      },
      { headers }
    );
  } catch {
    return NextResponse.json(
      {
        error: "Unable to verify store availability.",
      },
      {
        status: 503,
        headers,
      }
    );
  }
}