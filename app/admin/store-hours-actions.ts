"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMalaysiaDateTime } from "@/lib/store-hours";

export type StoreHoursActionState = {
  error: string;
  success: string;
};

function failure(message: string): StoreHoursActionState {
  return { error: message, success: "" };
}

function timeToMinute(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return null;
  }

  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

export async function updateTodayStoreHours(
  _previousState: StoreHoursActionState,
  formData: FormData
): Promise<StoreHoursActionState> {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return failure("Please sign in again.");
    }

    const { data: profile, error: roleError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (roleError || profile?.role !== "admin") {
      return failure("You do not have permission to edit store hours.");
    }

    // Do not trust today's date from the user's browser.
    const today = getMalaysiaDateTime().date;
    if (formData.get("operatingDate") !== today) {
      return failure("The date has changed. Refresh this page before saving.");
    }

    const mode = formData.get("mode");

    if (mode === "normal") {
      const { error } = await supabase
        .from("store_day_overrides")
        .delete()
        .eq("operating_date", today);

      if (error) {
        console.error("Store hours reset failed:", error.code);
        return failure("Unable to restore regular hours.");
      }
    } else if (mode === "closed" || mode === "custom") {
      const opening = mode === "custom"
        ? timeToMinute(formData.get("openingTime"))
        : null;
      const closing = mode === "custom"
        ? timeToMinute(formData.get("closingTime"))
        : null;

      if (mode === "custom" && (
        opening === null || closing === null ||
        opening >= closing || closing > 1439
      )) {
        return failure("Choose a closing time later than the opening time, on the same day.");
      }

      const { error } = await supabase
        .from("store_day_overrides")
        .upsert({
          operating_date: today,
          is_closed: mode === "closed",
          opening_minute: opening,
          closing_minute: closing,
        }, { onConflict: "operating_date" });

      if (error) {
        console.error("Store hours update failed:", error.code);
        return failure("Unable to save today's operating hours.");
      }
    } else {
      return failure("Invalid operating-hours option.");
    }

    revalidatePath("/admin");
    return {
      error: "",
      success: mode === "normal"
        ? "Regular hours restored for today."
        : "Today's operating hours have been saved.",
    };
  } catch {
    return failure("Unable to update store hours. Please try again.");
  }
}
