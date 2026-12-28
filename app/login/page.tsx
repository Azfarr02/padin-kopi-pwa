"use client";

import { Suspense, useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Coffee, LoaderCircle } from "lucide-react";
import CustomerShell from "@/components/customer-shell";
import AccountInput from "@/components/account-input";
import GoogleSignIn from "@/components/google-signin";
import { useLanguage } from "@/hooks/use-language";
import { accountText } from "@/lib/account-copy";
import { login } from "./actions";

function LoginForm() {
  const { language } = useLanguage();
  const t = (text: string) => accountText(language, text);
  const params = useSearchParams();
  const checkout = params.get("next") === "/checkout";
  const [state, formAction, pending] = useActionState(login, { error: "" });

  return (
    <CustomerShell language={language}>
      <div className="mx-auto max-w-sm py-4 sm:py-8">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <Coffee className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="font-serif text-4xl font-semibold tracking-tight">{t("Welcome back")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("Sign in to your account.")}</p>
        </div>

        <div className="mb-4">
          <GoogleSignIn checkout={checkout} />
        </div>
        <form action={formAction} className="space-y-5 rounded-3xl border border-border bg-card p-6 shadow-sm">
          <input type="hidden" name="next" value={checkout ? "/checkout" : "/account"} />
          <AccountInput label={t("Email address")} name="email" type="email"
            autoComplete="email" placeholder="you@example.com" maxLength={254} required />
          <AccountInput label={t("Password")} name="password" type="password"
            autoComplete="current-password" required />

          <Link href="/forgot-password" className="block text-right text-sm font-medium text-primary underline underline-offset-4">
            {language === "ms" ? "Lupa kata laluan?" : "Forgot password?"}
          </Link>
          {params.get("reset") === "success" && (
            <p role="status" className="rounded-xl bg-green-100 p-3 text-sm text-green-800">
              {language === "ms" ? "Kata laluan dikemas kini. Log masuk dengan kata laluan baharu." : "Password updated. Sign in with your new password."}
            </p>
          )}

          {params.get("google") === "failed" && !state.error && (
            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {t("Google sign-in failed or was cancelled. Please try again.")}
            </p>
          )}
          {params.get("confirmation") === "failed" && !state.error && (
            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {t("Email confirmation failed or expired. Please try signing in again.")}
            </p>
          )}
          {state.error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{t(state.error)}</p>}

          <button type="submit" disabled={pending}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60 motion-safe:active:scale-[0.97]">
            {pending && <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
            {pending ? t("Signing in...") : t("Sign in")}
          </button>

          <p className="text-center text-sm text-muted-foreground">
            {t("New to Pa’din?")}{" "}
            <Link href={checkout ? "/register?next=/checkout" : "/register"} className="font-semibold text-primary underline underline-offset-4">
              {t("Create an account")}
            </Link>
          </p>
        </form>
        <Link href="/" className="mt-6 block text-center text-sm font-medium text-muted-foreground hover:text-foreground">
          {t("Back to menu")}
        </Link>
      </div>
    </CustomerShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div role="status" className="p-8 text-center text-sm">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
