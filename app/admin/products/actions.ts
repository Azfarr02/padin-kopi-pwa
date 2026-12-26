"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type ProductActionState = {
  error: string;
  success: string;
};

export async function updateProductAvailability(
  _previousState: ProductActionState,
  formData: FormData
): Promise<ProductActionState> {
  const productId = String(
    formData.get("productId") ?? ""
  );

  const value = formData.get("available");

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      productId
    ) ||
    (value !== "true" && value !== "false")
  ) {
    return {
      error: "Invalid product information.",
      success: "",
    };
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: "You must sign in first.",
      success: "",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    return {
      error: "Access denied.",
      success: "",
    };
  }

  const available = value === "true";

  const { data, error } = await supabase
    .from("products")
    .update({
      is_available: available,
    })
    .eq("id", productId)
    .select("id")
    .single();

  if (error || !data) {
    return {
      error: "Unable to update product availability.",
      success: "",
    };
  }

  revalidatePath("/admin/products");

  return {
    error: "",
    success: available
      ? "Product is now available."
      : "Product marked as sold out.",
  };
}