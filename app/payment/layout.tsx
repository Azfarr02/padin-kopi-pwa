import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { readCustomerSession } from "@/lib/customer-session";
import { CheckoutAccountNotice, OrderAccountScope } from "@/components/order-account-scope";

async function PaymentContent({ children }: { children: ReactNode }) {
  await connection();
  const session = await readCustomerSession();

  if (session.kind === "signed-out") redirect("/login?next=/checkout");
  if (session.kind === "admin") redirect("/admin");
  if (session.kind !== "customer") return <CheckoutAccountNotice />;

  // Keep the existing payment page and receipt-upload logic untouched.
  return <OrderAccountScope customerId={session.id}>{children}</OrderAccountScope>;
}

export default function PaymentLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p role="status" className="p-8 text-center text-sm text-muted-foreground">Loading…</p>}>
      <PaymentContent>{children}</PaymentContent>
    </Suspense>
  );
}
