"use client";

import { useActionState } from "react";
import Link from "next/link";
import { LoaderCircle, LogOut, UserRound, ShoppingBag } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { accountText } from "@/lib/account-copy";
import { validateContact } from "@/lib/account-fields";
import { updateProfile } from "@/app/account/actions";
import { logout } from "@/app/login/actions";
import CustomerShell from "@/components/customer-shell";
import AccountInput from "@/components/account-input";

type Props = { name: string; phone: string; email: string; unavailable: boolean; checkout?: boolean };

export default function CustomerAccount({ name, phone, email, unavailable, checkout = false }: Props) {
  const { language } = useLanguage();
  const t = (text: string) => accountText(language, text);
  const needsProfile = !unavailable && !validateContact(name, phone);
  const [state, formAction, pending] = useActionState(updateProfile, { error: "", success: "" });

  return (
    <CustomerShell language={language}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="font-serif text-4xl font-semibold tracking-tight">{t("My account")}</h1>
        <form action={logout}>
          <button type="submit" className="flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 text-sm font-semibold">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            {t("Sign out")}
          </button>
        </form>
      </div>

      {!unavailable && (
        <Link href="/account/orders" prefetch={false} className="mt-5 flex min-h-12 items-center gap-3 rounded-xl bg-primary px-4 font-semibold text-primary-foreground">
          <ShoppingBag className="h-5 w-5" aria-hidden="true" />
          {language === "ms" ? "Pesanan saya" : "My orders"}
        </Link>
      )}

      {unavailable ? (
        <p role="alert" className="mt-6 rounded-xl border border-border bg-card p-5 text-sm text-destructive">
          {t("Unable to load your account. Please contact the stall owner.")}
        </p>
      ) : (
        <section className="mt-6 rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <UserRound className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-semibold">{t("Your profile")}</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">{t("Keep your contact details up to date for pickup orders.")}</p>
          {needsProfile && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold">{t("Complete your profile")}</p>
              <p className="mt-1">{t("Add your name and phone number for pickup orders.")}</p>
            </div>
          )}
          <div className="mt-5 min-w-0 rounded-xl bg-muted p-4">
            <p className="text-sm text-muted-foreground">{t("Email address")}</p>
            <p className="mt-1 wrap-anywhere font-medium">{email}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t("Your email is managed by your sign-in account.")}</p>
          </div>
          <form action={formAction} className="mt-5 space-y-4">
            <AccountInput label={t("Full name")} name="name" autoComplete="name"
              defaultValue={name} minLength={2} maxLength={100} required />
            <AccountInput label={t("Phone number")} name="phone" type="tel" autoComplete="tel"
              defaultValue={phone} maxLength={24} required />
            {state.error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{t(state.error)}</p>}
            {state.success && <p role="status" className="rounded-lg bg-green-100 p-3 text-sm text-green-800">{t(state.success)}</p>}
            <button type="submit" disabled={pending}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60 motion-safe:active:scale-[0.97]">
              {pending && <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
              {pending ? t("Saving...") : t("Save profile")}
            </button>
          </form>
        </section>
      )}

      <Link href={checkout ? "/checkout" : "/#menu"} className="mt-6 flex min-h-12 items-center justify-center rounded-xl border border-primary px-4 font-semibold text-primary transition-colors hover:bg-muted">
        {checkout ? (language === "ms" ? "Kembali ke pembayaran" : "Return to checkout") : t("Continue ordering")}
      </Link>
    </CustomerShell>
  );
}
