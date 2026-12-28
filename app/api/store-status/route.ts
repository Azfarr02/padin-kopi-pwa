import { connection, NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";
import { parseStoreAvailability } from "@/lib/store-availability";

const headers = { "Cache-Control": "no-store" };

export async function GET() {
  try {
    await connection();
    const supabase = createPublicClient();

    // A single database call provides both the schedule and all pickup slots.
    const { data, error } = await supabase.rpc("get_store_availability");
    const availability = parseStoreAvailability(data);

    if (error || !availability) {
      console.error("Store availability failed:", error?.code ?? "invalid-response");
      throw new Error("Unable to load store settings.");
    }

    return NextResponse.json(availability, { headers });
  } catch {
    return NextResponse.json(
      { error: "Unable to verify store availability." },
      { status: 503, headers }
    );
  }
}
