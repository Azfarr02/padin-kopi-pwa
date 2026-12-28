"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { checkoutReturn, validateContact } from "@/lib/account-fields";

type State = { error: string; success: string };

function fail(error: string): State {
  return { error, success: "" };
}

export async function register(
  _previousState: State,
  formData: FormData
): Promise<State> {
  const contact = validateContact(formData.get("name"), formData.get("phone"));
  const email = formData.get("email");
  const password = formData.get("password");
  const confirmation = formData.get("confirmPassword");

  if (!contact) return fail("Please enter a valid name and phone number.");
  if (typeof email !== "string" || email.trim().length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return fail("Please enter a valid email address.");
  }
  if (typeof password !== "string" || password.length < 12 || password.length > 128) {
    return fail("Password must have at least 12 characters.");
  }
  if (password !== confirmation) return fail("Passwords do not match.");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        full_name: contact.displayName,
        contact_phone: contact.phone,
      },
    },
  });

  if (error) {
    // Do not expose account-existence details or raw auth-service errors.
    console.error("Customer registration failed:", error.code ?? "auth-error");
    return fail("Unable to register. Please check your details and try again.");
  }

  if (data.session && data.user) {
    // This branch also supports a development project with email confirmation off.
    redirect(checkoutReturn(formData.get("next")));
  }

  // With email confirmation enabled, no authenticated session exists yet.
  return {
    error: "",
    success: "If registration was successful, check your email to confirm your account. If you already have an account, sign in instead.",
  };
}
