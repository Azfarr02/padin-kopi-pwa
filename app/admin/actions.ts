"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type StoreActionState = {
  error: string;
  success: string;
};

export async function updateStoreStatus(
  _previousState: StoreActionState,
  formData: FormData
): Promise<StoreActionState> {
  const supabase = await createClient();

  const value = formData.get("acceptingOrders");

  if (value !== "true" && value !== "false") {
    return {
      error: "Invalid store status.",
      success: "",
    };
  }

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

  const acceptingOrders = value === "true";

  const { data, error } = await supabase
    .from("store_settings")
    .update({
      accepting_orders: acceptingOrders,
    })
    .eq("id", 1)
    .select("id")
    .single();

  if (error || !data) {
    return {
      error: "Unable to update store status.",
      success: "",
    };
  }

  revalidatePath("/admin");

  return {
    error: "",
    success: acceptingOrders
      ? "Normal operating hours resumed."
      : "Incoming orders paused.",
  };
}