import "server-only";
import { createClient } from "@/lib/supabase/server";
import { validateContact } from "@/lib/account-fields";

export async function readCustomerSession() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { kind: "signed-out" } as const;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role,display_name,phone")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) return { kind: "unavailable" } as const;
  if (profile.role === "admin") return { kind: "admin" } as const;
  if (profile.role !== "customer") return { kind: "unavailable" } as const;

  return {
    kind: "customer",
    id: user.id,
    contact: validateContact(profile.display_name, profile.phone),
  } as const;
}
