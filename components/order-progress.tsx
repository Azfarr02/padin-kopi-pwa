"use client";

import { Check, Circle, Clock3 } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { customerText } from "@/lib/customer-i18n";

const steps = [
  { status: "awaiting_payment", label: "Awaiting payment" },
  { status: "payment_submitted", label: "Verifying payment" },
  { status: "confirmed", label: "Order confirmed" },
  { status: "preparing", label: "Preparing your drinks" },
  { status: "ready", label: "Ready for pickup" },
  { status: "completed", label: "Order collected" },
];

export default function OrderProgress({
  status,
  isTest,
}: {
  status: string;
  isTest: boolean;
}) {
  const { language } = useLanguage();
  const t = (text: string) => customerText(language, text);

  if (status === "cancelled") {
    return (
      <section lang={language} className="rounded-3xl border border-border bg-card p-5 sm:p-6">
        <h2 className="font-serif text-xl font-semibold">{t("Order cancelled")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("Contact the stall if you need assistance with an earlier payment.")}
        </p>
      </section>
    );
  }

  const index = status === "payment_rejected"
    ? 0
    : steps.findIndex((step) => step.status === status);

  if (index < 0) return null;

  return (
    <section lang={language} aria-label={t("Order progress")} className="rounded-3xl border border-border bg-card p-5 sm:p-6">
      <h2 className="font-serif text-2xl font-semibold">{t("Order progress")}</h2>

      {isTest && <p className="mt-2 text-sm text-muted-foreground">{t("Simulated order status.")}</p>}

      <ol className="mt-5">
        {steps.map((step, i) => {
          const done = i < index || (status === "completed" && i === index);
          const current = i === index;
          return (
            <li
              key={step.status}
              aria-current={current ? "step" : undefined}
              className={"relative flex items-start gap-3 pb-5 text-sm last:pb-0 " + (current ? "font-semibold" : done ? "text-foreground" : "text-muted-foreground")}
            >
              {i < steps.length - 1 && (
                <span aria-hidden="true" className={`absolute left-[15px] top-8 bottom-0 w-0.5 ${done ? "bg-green-300" : "bg-border"}`} />
              )}
              <span aria-hidden="true" className={"relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full " +
                (done ? "bg-green-100 text-green-800" : current ? "bg-primary text-primary-foreground" : "bg-muted")}>
                {done ? <Check className="h-4 w-4" /> : current ? <Clock3 className="h-4 w-4" /> : <Circle className="h-3 w-3" />}
              </span>
              <span className="pt-1.5">{t(step.label)}</span>
            </li>
          );
        })}
      </ol>

      {status === "payment_rejected" && (
        <p role="status" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {t("Payment was not verified. If you already transferred money, do not pay again. Contact the stall or submit the correct receipt.")}
        </p>
      )}

      {status === "ready" && (
        <p role="status" className="mt-5 rounded-xl bg-green-100 p-4 text-sm font-semibold text-green-900">
          {isTest ? t("Test order is marked ready.") : t("Your drinks are ready. Show your queue number at the stall.")}
        </p>
      )}

      {status === "completed" && (
        <p role="status" className="mt-5 rounded-xl bg-green-100 p-4 text-sm font-semibold text-green-900">
          {isTest ? t("Test order completed.") : t("Thank you for ordering with us!")}
        </p>
      )}
    </section>
  );
}
