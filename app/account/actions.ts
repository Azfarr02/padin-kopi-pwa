"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { validateContact } from "@/lib/account-fields";

type State = { error: string; success: string };

function fail(error: string): State {
  return { error, success: "" };
}

export async function updateProfile(
  _previousState: State,
  formData: FormData
): Promise<State> {
  const contact = validateContact(formData.get("name"), formData.get("phone"));
  if (!contact) return fail("Please enter a valid name and phone number.");

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) return fail("Please sign in again.");

  const { data, error } = await supabase
    .from("profiles")
    .update({ display_name: contact.displayName, phone: contact.phone })
    .eq("id", user.id)
    .eq("role", "customer")
    .select("id")
    .maybeSingle();

  if (error || !data) return fail("Unable to save your profile. Please try again.");

  revalidatePath("/account");
  return { error: "", success: "Profile saved." };
}
