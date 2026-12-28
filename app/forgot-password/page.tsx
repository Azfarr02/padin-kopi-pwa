"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { KeyRound, LoaderCircle } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import CustomerShell from "@/components/customer-shell";
import AccountInput from "@/components/account-input";
import { sendRecoveryCode, resetPassword } from "./actions";

const labels = {
  sent: [
    "If this address can receive account recovery email, a code will arrive shortly. Check your spam folder.",
    "Jika alamat ini boleh menerima e-mel pemulihan akaun, kod akan dihantar. Semak folder spam.",
  ],
  invalid_email: ["Enter a valid email address.", "Masukkan alamat e-mel yang sah."],
  invalid_code: ["The recovery code is invalid or expired. Check your code or request a new one.", "Kod pemulihan tidak sah atau tamat tempoh. Semak kod atau minta kod baharu."],
  invalid_password: ["Use a password with 12–128 characters.", "Gunakan kata laluan 12–128 aksara."],
  mismatch: ["Passwords do not match.", "Kata laluan tidak sepadan."],
  failed: ["Unable to reset the password. Request a new code and try again.", "Kata laluan tidak dapat ditetapkan semula. Minta kod baharu dan cuba lagi."],
  updated: ["Password updated. Sign in again.", "Kata laluan dikemas kini. Log masuk semula."],
  idle: ["", ""],
} as const;

export default function ForgotPasswordPage() {
  const { language } = useLanguage();
  const ms = language === "ms";
  const [email, setEmail] = useState("");
  const [sendState, sendAction, sending] = useActionState<
  Awaited<ReturnType<typeof sendRecoveryCode>>,
  FormData
>(sendRecoveryCode, { status: "idle" });

const [resetState, resetAction, resetting] = useActionState<
  Awaited<ReturnType<typeof resetPassword>>,
  FormData
>(resetPassword, { status: "idle" });
  const busy = sending || resetting;

  return (
    <CustomerShell language={language}>
      <div className="mx-auto max-w-md py-4 sm:py-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <KeyRound className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="font-serif text-3xl font-semibold">{ms ? "Tetapkan semula kata laluan" : "Reset password"}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {ms ? "Khusus untuk akaun e-mel dan kata laluan." : "For accounts using an email address and password."}
          </p>
        </div>

        <form action={sendAction} className="space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <AccountInput label={ms ? "Alamat e-mel" : "Email address"} name="email"
            type="email" value={email} onChange={(event) => setEmail(event.target.value)}
            autoComplete="email" maxLength={254} required disabled={busy} />
          <button type="submit" disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 font-medium text-primary-foreground disabled:opacity-50">
            {sending && <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
            {ms ? "Hantar kod pemulihan" : "Send recovery code"}
          </button>
          {sendState.status !== "idle" && (
            <p role={sendState.status === "sent" ? "status" : "alert"}
              className={"rounded-xl p-3 text-sm " + (sendState.status === "sent" ? "bg-muted" : "bg-destructive/10 text-destructive")}>
              {labels[sendState.status][ms ? 1 : 0]}
            </p>
          )}
        </form>

        <form action={resetAction} className="mt-5 space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <input type="hidden" name="email" value={email} />
          <h2 className="font-serif text-xl font-semibold">{ms ? "Masukkan kod dan kata laluan baharu" : "Enter your code and new password"}</h2>
          <AccountInput label={ms ? "Kod pemulihan" : "Recovery code"} name="code"
            type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}"
            minLength={6} maxLength={10} required disabled={busy} />
          <AccountInput label={ms ? "Kata laluan baharu" : "New password"} name="password"
            type="password" autoComplete="new-password" minLength={12} maxLength={128} required disabled={busy} />
          <p className="text-xs text-muted-foreground">{ms ? "Gunakan sekurang-kurangnya 12 aksara." : "Use at least 12 characters."}</p>
          <AccountInput label={ms ? "Sahkan kata laluan" : "Confirm password"} name="confirmPassword"
            type="password" autoComplete="new-password" minLength={12} maxLength={128} required disabled={busy} />
          {resetState.status !== "idle" && (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              {labels[resetState.status][ms ? 1 : 0]}
            </p>
          )}
          <button type="submit" disabled={busy || !email.trim()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 font-medium text-primary-foreground disabled:opacity-50">
            {resetting && <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
            {ms ? "Tetapkan semula kata laluan" : "Reset password"}
          </button>
        </form>
        <p className="mt-5 text-center text-xs text-muted-foreground">
          {ms ? "Jika anda menggunakan Google, kata laluan Google diuruskan oleh Google." : "If you sign in with Google, your Google password is managed by Google."}
        </p>
        <Link href="/login" className="mt-5 block text-center text-sm font-medium text-primary underline underline-offset-4">{ms ? "Kembali ke log masuk" : "Back to sign in"}</Link>
      </div>
    </CustomerShell>
  );
}
