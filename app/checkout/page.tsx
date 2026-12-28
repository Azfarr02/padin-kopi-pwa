import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { readCustomerSession } from "@/lib/customer-session";
import CheckoutClient from "@/components/checkout-client";
import { CheckoutAccountNotice, OrderAccountScope } from "@/components/order-account-scope";

async function CheckoutContent() {
  await connection();
  const session = await readCustomerSession();

  if (session.kind === "signed-out") redirect("/login?next=/checkout");
  if (session.kind === "admin") redirect("/admin");
  if (session.kind !== "customer") return <CheckoutAccountNotice />;
  if (!session.contact) return <CheckoutAccountNotice incomplete />;

  return (
    <OrderAccountScope customerId={session.id}>
      <CheckoutClient
        key={session.id}
        customerId={session.id}
        name={session.contact.displayName}
        phone={session.contact.phone}
      />
    </OrderAccountScope>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<p role="status" className="p-8 text-center text-sm text-muted-foreground">Loading…</p>}>
      <CheckoutContent />
    </Suspense>
  );
}
