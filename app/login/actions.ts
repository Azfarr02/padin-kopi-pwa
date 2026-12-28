"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { checkoutReturn } from "@/lib/account-fields";

type LoginState = { error: string };

export async function login(
  _previousState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = formData.get("email");
  const password = formData.get("password");

  if (typeof email !== "string" || !email.trim() || email.length > 254 ||
      typeof password !== "string" || !password || password.length > 1024) {
    return { error: "Please enter your email and password." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error || !data.user) {
    return { error: "Unable to sign in. Please check your credentials." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();

  // Authorization comes from the protected database profile, not the form.
  if (profileError || (profile?.role !== "admin" && profile?.role !== "customer")) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: "Unable to load your account. Please contact the stall owner." };
  }

  if (profile.role === "admin") redirect("/admin");
  redirect(checkoutReturn(formData.get("next")));
}

export async function logout() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) throw new Error("Unable to sign out.");
  redirect("/login");
}
