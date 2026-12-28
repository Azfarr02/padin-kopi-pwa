"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { activateOrderAccount, getActiveOrderAccount, subscribeReceipt } from "@/lib/order-request";
import { useLanguage } from "@/hooks/use-language";
import CustomerShell from "@/components/customer-shell";
import Link from "next/link";

function serverSnapshot() { return null; }

export function OrderAccountScope({ customerId, children }: {
  customerId: string;
  children: ReactNode;
}) {
  const active = useSyncExternalStore(
    subscribeReceipt, getActiveOrderAccount, serverSnapshot
  );
  useEffect(() => {
    activateOrderAccount(customerId);
  }, [customerId]);

  // Never mount checkout/payment against a previous customer's storage.
  if (active !== customerId) {
    return <p role="status" className="p-8 text-center text-sm text-muted-foreground">Loading…</p>;
  }
  return children;
}

export function CheckoutAccountNotice({ incomplete = false }: { incomplete?: boolean }) {
  const { language } = useLanguage();
  const malay = language === "ms";

  return (
    <CustomerShell language={language}>
      <section className="mx-auto max-w-md rounded-3xl border border-border bg-card p-6 shadow-sm">
        <h1 className="font-serif text-3xl font-semibold">
          {incomplete ? (malay ? "Lengkapkan profil anda" : "Complete your profile") :
            (malay ? "Profil tidak tersedia" : "Account unavailable")}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {incomplete ?
            (malay ? "Simpan nama dan nombor telefon sebelum membuat pesanan. Troli anda tidak akan dipadam." :
              "Save your name and phone number before ordering. Your cart will be kept.") :
            (malay ? "Profil anda tidak dapat disahkan. Sila cuba lagi." :
              "Your account could not be verified. Please try again.")}
        </p>
        <Link href="/account?next=/checkout" className="mt-6 flex min-h-12 items-center justify-center rounded-xl bg-primary px-4 font-medium text-primary-foreground">
          {malay ? "Akaun saya" : "My account"}
        </Link>
        <Link href="/#cart" className="mt-4 block text-center text-sm text-muted-foreground">
          {malay ? "Kembali ke troli" : "Back to cart"}
        </Link>
      </section>
    </CustomerShell>
  );
}
