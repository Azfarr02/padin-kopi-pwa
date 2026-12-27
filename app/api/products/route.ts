import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";
import type { Product } from "@/lib/menu";

export async function GET() {
  try {
    const supabase = createPublicClient();

    const { data, error } = await supabase
      .from("products")
      .select(`
        slug,
        name,
        description_en,
        description_ms,
        price_in_sen,
        is_available
      `)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("id", { ascending: true });

    if (error) {
      console.error("Product query failed:", error.code);
      return NextResponse.json(
        { error: "Unable to retrieve products." },
        { status: 500 }
      );
    }

    const products: Product[] = (data ?? []).map((item) => ({
      id: item.slug,
      name: item.name,
      description: item.description_en ?? "",
      descriptionMs: item.description_ms ?? "",
      priceInSen: item.price_in_sen,
      available: item.is_available,
    }));

    return NextResponse.json(
      { products },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to connect to product service." },
      { status: 500 }
    );
  }
}
