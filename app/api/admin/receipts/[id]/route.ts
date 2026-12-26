import { NextResponse } from "next/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
};

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return fail("Receipt not found.", 404);
    }

    const auth = await createClient();
    const { data: { user }, error: authError } = await auth.auth.getUser();
    if (authError || !user) return fail("Please sign in.", 401);

    const { data: profile, error: profileError } = await auth
      .from("profiles").select("role").eq("id", user.id).single();

    if (profileError || profile?.role !== "admin") return fail("Access denied.", 403);

    // The administrator's RLS-protected client resolves the receipt.
    // Never accept a storage path directly from the browser.
    const { data: receipt, error: receiptError } = await auth
      .from("payment_receipts").select("object_path").eq("id", id).single();

    if (receiptError || !receipt) return fail("Receipt not found.", 404);

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secret = process.env.SUPABASE_SECRET_KEY;

    if (!url || !secret) return fail("Receipt service is unavailable.", 503);

    const service = createServiceClient(url, secret, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    const { data, error } = await service.storage
      .from("payment-receipts")
      .createSignedUrl(receipt.object_path, 60, { download: true });

    if (error || !data?.signedUrl) return fail("Unable to open receipt.", 503);

    return NextResponse.redirect(data.signedUrl, { status: 302, headers });
  } catch {
    return fail("Unable to open receipt.", 503);
  }
}
