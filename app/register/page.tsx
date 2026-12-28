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
import { register } from "./actions";

function RegisterForm() {
  const { language } = useLanguage();
  const t = (text: string) => accountText(language, text);
  const checkout = useSearchParams().get("next") === "/checkout";
  const [state, formAction, pending] = useActionState(register, { error: "", success: "" });

  return (
    <CustomerShell language={language}>
      <div className="mx-auto max-w-sm py-4 sm:py-8">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <Coffee className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="font-serif text-4xl font-semibold tracking-tight">{t("Create an account")}</h1>
        </div>
        <div className="mb-4">
          <GoogleSignIn checkout={checkout} />
        </div>
        <form action={formAction} className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
          <input type="hidden" name="next" value={checkout ? "/checkout" : "/account"} />
          <AccountInput label={t("Full name")} name="name" autoComplete="name" minLength={2} maxLength={100} required />
          <AccountInput label={t("Email address")} name="email" type="email" autoComplete="email" maxLength={254} required />
          <AccountInput label={t("Phone number")} name="phone" type="tel" autoComplete="tel"
            placeholder="01X-XXXXXXX" maxLength={24} required />
          <AccountInput label={t("Password")} name="password" type="password" autoComplete="new-password"
            minLength={12} maxLength={128} required />
          <p className="-mt-2 text-xs text-muted-foreground">{t("Use a unique password with at least 12 characters.")}</p>
          <AccountInput label={t("Confirm password")} name="confirmPassword" type="password"
            autoComplete="new-password" minLength={12} maxLength={128} required />

          {state.error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{t(state.error)}</p>}
          {state.success && <p role="status" className="rounded-lg bg-green-100 p-3 text-sm text-green-800">{t(state.success)}</p>}
          <button type="submit" disabled={pending}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60 motion-safe:active:scale-[0.97]">
            {pending && <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
            {pending ? t("Creating account...") : t("Create account")}
          </button>
          <p className="text-center text-sm text-muted-foreground">
            {t("Already have an account?")}{" "}
            <Link href={checkout ? "/login?next=/checkout" : "/login"} className="font-semibold text-primary underline underline-offset-4">
              {t("Sign in")}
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

export default function RegisterPage() {
  return (
    <Suspense fallback={<div role="status" className="p-8 text-center text-sm">Loading...</div>}>
      <RegisterForm />
    </Suspense>
  );
}
