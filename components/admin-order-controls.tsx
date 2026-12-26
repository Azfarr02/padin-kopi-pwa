"use client";

import { useActionState } from "react";
import { ExternalLink, LoaderCircle } from "lucide-react";
import { advanceOrder, reviewPayment } from "@/app/admin/orders/actions";
import { formatPrice } from "@/lib/menu";

type Props = {
  orderId: string;
  status: string;
  totalInSen: number;
  isTest: boolean;
  pendingReceiptId: string | null;
};

const buttonClass = "flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 motion-safe:active:scale-[0.97]";
const inputClass = "mt-2 min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm";

function Feedback({ state }: { state: { error: string; success: string } }) {
  return (
    <>
      {state.error && <p role="alert" className="mt-3 text-sm text-destructive">{state.error}</p>}
      {state.success && <p role="status" className="mt-3 text-sm text-green-700 dark:text-green-400">{state.success}</p>}
    </>
  );
}

export default function AdminOrderControls({ orderId, status, totalInSen, isTest, pendingReceiptId }: Props) {
  const [reviewState, reviewAction, reviewing] = useActionState(reviewPayment, { error: "", success: "" });
  const [advanceState, advanceAction, advancing] = useActionState(advanceOrder, { error: "", success: "" });

  const next = status === "confirmed" ? { status: "preparing", label: "Start preparing" }
    : status === "preparing" ? { status: "ready", label: "Mark ready for pickup" }
    : status === "ready" ? { status: "completed", label: "Complete order" }
    : null;

  if (status === "payment_submitted" && pendingReceiptId) {
    return (
      <div className="mt-5 space-y-4 border-t border-border pt-5">
        <a
          href={"/api/admin/receipts/" + pendingReceiptId}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-medium"
        >
          Download private receipt
          <ExternalLink className="h-4 w-4" />
        </a>

        <p className="text-sm text-muted-foreground">
          {isTest
            ? "This is a test order. Do not check or confirm a real transfer."
            : "Open the merchant bank app and check the actual transaction, reference and original payment amount before any merchant fee. A screenshot alone is not proof."}
        </p>

        <form action={reviewAction} className="space-y-3 rounded-xl border border-border p-4">
          <input type="hidden" name="receiptId" value={pendingReceiptId} />
          <input type="hidden" name="decision" value="verify" />

          <fieldset disabled={reviewing} className="space-y-3">
            <label className="block text-sm font-medium">
              {isTest ? "Test received amount (RM)" : "Gross transaction amount (RM)"}
              <input name="receivedAmount" type="text" inputMode="decimal" required maxLength={13}
                placeholder={(totalInSen / 100).toFixed(2)} className={inputClass} />
            </label>

            {!isTest && (
              <label className="block text-sm font-medium">
                Bank transaction reference
                <input name="bankReference" type="text" required minLength={4} maxLength={120}
                  autoComplete="off" className={inputClass} />
              </label>
            )}

            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="bankChecked" value="yes" required className="mt-0.5 h-5 w-5 shrink-0 accent-primary" />
              {isTest ? "I understand this is a simulated payment." : "I verified the actual bank transaction and gross payment amount (before fees)."}
            </label>

            <button type="submit" className={buttonClass + " bg-primary text-primary-foreground"}>
              {reviewing && <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" />}
              {isTest ? "Simulate payment verification" : "Verify payment"}
            </button>
          </fieldset>
        </form>

        <details className="rounded-xl border border-border p-4">
          <summary className="cursor-pointer text-sm font-medium text-destructive">Reject payment</summary>
          <form action={reviewAction} className="mt-3 space-y-3">
            <input type="hidden" name="receiptId" value={pendingReceiptId} />
            <input type="hidden" name="decision" value="reject" />
            <label className="block text-sm font-medium">
              Reason
              <textarea name="reason" required minLength={3} maxLength={300} disabled={reviewing} className={inputClass} />
            </label>
            <button type="submit" disabled={reviewing} className={buttonClass + " border border-destructive text-destructive"}>
              Reject payment
            </button>
          </form>
        </details>

        <Feedback state={reviewState} />
      </div>
    );
  }

  if (next) {
    return (
      <form action={advanceAction} className="mt-5 space-y-3">
        <input type="hidden" name="orderId" value={orderId} />
        <input type="hidden" name="expectedStatus" value={status} />
        <input type="hidden" name="nextStatus" value={next.status} />
        <button type="submit" disabled={advancing} className={buttonClass + " bg-primary text-primary-foreground"}>
          {advancing && <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" />}
          {next.label}
        </button>
        <Feedback state={advanceState} />
      </form>
    );
  }

  if (status === "payment_submitted") {
    return <p role="alert" className="mt-4 text-sm text-destructive">No pending payment receipt found. Refresh before reviewing.</p>;
  }

  const note = status === "awaiting_payment" ? "Waiting for customer payment."
    : status === "payment_rejected" ? "Waiting for a new receipt."
    : status === "completed" ? "Order completed."
    : status === "cancelled" ? "Order cancelled."
    : "No action available.";

  return <p className="mt-4 text-sm text-muted-foreground">{note} Total: {formatPrice(totalInSen)}.</p>;
}
