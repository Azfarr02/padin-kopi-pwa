"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type RecoveryState = {
  status: "idle" | "sent" | "invalid_email" | "invalid_code" | "invalid_password" | "mismatch" | "failed" | "updated";
};

function emailFrom(formData: FormData): string | null {
  const value = formData.get("email");
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export async function sendRecoveryCode(
  _previous: RecoveryState, formData: FormData
): Promise<RecoveryState> {
  const email = emailFrom(formData);
  if (!email) return { status: "invalid_email" };

  // Give the same message for existing and unknown addresses. Do not log email.
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) console.error("Recovery email request failed:", error.code ?? "auth-error");
  } catch {
    console.error("Recovery email service unavailable.");
  }
  return { status: "sent" };
}

export async function resetPassword(
  _previous: RecoveryState, formData: FormData
): Promise<RecoveryState> {
  const email = emailFrom(formData);
  const token = formData.get("code");
  const password = formData.get("password");
  const confirmation = formData.get("confirmPassword");

  if (!email) return { status: "invalid_email" };
  if (typeof token !== "string" || !/^\d{6,10}$/.test(token.trim())) {
    return { status: "invalid_code" };
  }
  if (typeof password !== "string" || password.length < 12 || password.length > 128) {
    return { status: "invalid_password" };
  }
  if (password !== confirmation) return { status: "mismatch" };

  let passwordUpdated = false;
  try {
    const supabase = await createClient();

    // Supabase verifies the one-time recovery code. Do not change the
    // password of an existing browser session merely because it is logged in.
    const { data, error } = await supabase.auth.verifyOtp({
      email, token: token.trim(), type: "recovery",
    });
    if (error || !data.session || !data.user) return { status: "invalid_code" };

    try {
      if (data.user.email?.toLowerCase() !== email) return { status: "failed" };
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        console.error("Password recovery update failed:", updateError.code ?? "auth-error");
        return { status: "failed" };
      }
      passwordUpdated = true;
    } finally {
      // Recovery grants an authenticated session. End it even if updating
      // failed. After success, try global sign-out to revoke refresh tokens.
      try {
        const { error: signOutError } = await supabase.auth.signOut({
          scope: passwordUpdated ? "global" : "local",
        });
        if (signOutError) {
          const { error: localError } = await supabase.auth.signOut({ scope: "local" });
          if (localError) console.error("Recovery session sign-out failed:", localError.code ?? "auth-error");
        }
      } catch {
        try { await supabase.auth.signOut({ scope: "local" }); }
        catch { console.error("Recovery session cleanup failed."); }
      }
    }
  } catch {
    console.error("Password recovery processing failed.");
    return { status: "failed" };
  }

  if (passwordUpdated) redirect("/login?reset=success");
  return { status: "failed" };
}
