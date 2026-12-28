"use client";

import { Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, CheckCircle2, Clock3, LoaderCircle, Upload, QrCode } from "lucide-react";
import { formatPrice } from "@/lib/menu";
import { useLanguage } from "@/hooks/use-language";
import CustomerShell from "@/components/customer-shell";
import { customerText, customerTextLanguage } from "@/lib/customer-i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrderRealtime } from "@/hooks/use-order-realtime";
import OrderProgress from "@/components/order-progress";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getReceiptSnapshot,
  getServerReceiptSnapshot,
  subscribeReceipt,
  parseReceipt,
  clearFinishedOrder,
} from "@/lib/order-request";

type PaymentInfo = {
  order: {
    orderId: string;
    queueNumber: number;
    totalInSen: number;
    status: string;
    orderDate: string;
    isTest: boolean;
  };
  mode: "test" | "live" | "disabled";
  pickupDatePassed: boolean;
  merchantName: string | null;
  qrPath: string | null;
};

const MAX_BYTES = 3 * 1024 * 1024;

function paymentLabel(status: string) {
  switch (status) {
    case "awaiting_payment": return "Awaiting payment";
    case "payment_submitted": return "Awaiting verification";
    case "payment_rejected": return "Payment not verified";
    case "confirmed":
    case "preparing":
    case "ready":
    case "completed": return "Payment verified";
    case "cancelled": return "Order cancelled";
    default: return "Checking order status";
  }
}

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function PaymentSelection() {
  const { language } = useLanguage();
  const params = useSearchParams();
  const rawReceipt = useSyncExternalStore(subscribeReceipt, getReceiptSnapshot, getServerReceiptSnapshot);
  const explicitOrder = params.get("order");
  const candidate = explicitOrder ?? parseReceipt(rawReceipt)?.orderId;
  const orderId = candidate && UUID_V4.test(candidate) ? candidate.toLowerCase() : null;

  if (!orderId) {
    return (
      <CustomerShell language={language}>
        <h1 className="font-serif text-3xl font-semibold">{language === "ms" ? "Tiada pesanan" : "No order selected"}</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {language === "ms" ? "Pilih pesanan daripada Pesanan Saya." : "Choose an order from My Orders to continue."}
        </p>
        <Link href="/account/orders" className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 text-primary-foreground">
          {language === "ms" ? "Pesanan saya" : "My orders"}
        </Link>
      </CustomerShell>
    );
  }

  // Remount when the selected order changes so files/notices cannot cross orders.
  return <PaymentOrder key={orderId} orderId={orderId} />;
}

export default function PaymentPage() {
  return (
    <Suspense fallback={<p role="status" className="p-8 text-center text-sm">Loading…</p>}>
      <PaymentSelection />
    </Suspense>
  );
}

function PaymentOrder({ orderId }: { orderId: string }) {
  const { language } = useLanguage();
  const t = (text: string) => customerText(language, text);
  const router = useRouter();

  const [info, setInfo] = useState<PaymentInfo | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [restartError, setRestartError] = useState(false);
  const onOrderChange = useCallback(() => {
    setAttempt((previous) => previous + 1);
  }, []);

  const finished = info?.order.orderId === orderId &&
    ["completed", "cancelled"].includes(info?.order.status ?? "");

  const live = useOrderRealtime(
    "customer",
    onOrderChange,
    !finished
  );

  useEffect(() => {
    if (finished) return;

    let disposed = false;
    let active: AbortController | null = null;

    async function load() {
      if (active || disposed) return;

      const controller = new AbortController();
      active = controller;
      const timeout = setTimeout(() => controller.abort(), 8000);

      try {
        const response = await fetch("/api/payments", {
          cache: "no-store",
          signal: controller.signal,
          headers: {
            "x-order-id": orderId,

          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load payment details.");
        }

        if (data.order?.orderId !== orderId || !["test", "live", "disabled"].includes(data.mode)) {
          throw new Error("Unable to verify payment details.");
        }

        if (!disposed) {
          setInfo(data);
          setError("");
        }
      } catch (error) {
        if (!disposed) {
          setInfo(null);
          setError(error instanceof Error && error.name !== "AbortError"
            ? error.message
            : "Unable to load payment details. Try again.");
        }
      } finally {
        clearTimeout(timeout);
        active = null;
      }
    }

    function check() {
      if (document.visibilityState === "visible") void load();
    }

    void load();
    const timer = setInterval(check, live ? 60000 : 10000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);

    return () => {
      disposed = true;
      active?.abort();
      clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [orderId, attempt, live, finished]);

  const current = info?.order.orderId === orderId ? info : null;

  const canSubmit = !!current &&
    current.mode !== "disabled" &&
    ["awaiting_payment", "payment_rejected"].includes(current.order.status);

  async function submitReceipt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (uploading || !canSubmit || !file) return;

    setNotice("");

    if (!["image/png", "image/jpeg"].includes(file.type) || file.size < 1 || file.size > MAX_BYTES) {
      setNotice("Choose a JPG or PNG image no larger than 3 MB.");
      return;
    }

    setUploading(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);

    try {
      const response = await fetch("/api/payments", {
        method: "POST",
        cache: "no-store",
        signal: controller.signal,
        headers: {
          "Content-Type": file.type,
          "x-order-id": orderId,

        },
        body: file,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to submit your receipt.");
      }

      if (typeof data.receipt?.orderStatus !== "string") {
        throw new Error("Unable to confirm receipt submission. Retry with the same image.");
      }

      setInfo((previous) => previous && previous.order.orderId === orderId
        ? {
            ...previous,
            order: {
              ...previous.order,
              status: data.receipt.orderStatus,
              isTest: data.receipt.isTest === true,
            },
          }
        : previous
      );

      setFile(null);
      setNotice("Receipt submitted. Payment has not been verified yet.");
      setAttempt((previous) => previous + 1);
    } catch (error) {
      setNotice(controller.signal.aborted
        ? "Submission interrupted. Retry with exactly the same image."
        : error instanceof Error
          ? error.message
          : "Unable to submit your receipt.");

      // Check the database in case the submission committed before the connection dropped.
      setAttempt((previous) => previous + 1);
    } finally {
      clearTimeout(timeout);
      setUploading(false);
    }
  }

  return (
    <CustomerShell language={language} wide>
      <Link href="/account/orders" className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />
        {language === "ms" ? "Pesanan saya" : "My orders"}
      </Link>

      <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">{t("DuitNow QR payment")}</h1>

      {!current ? (
        error ? (
          <div role="alert" className="mt-6 space-y-3 rounded-xl border border-border p-5">
            <p lang={customerTextLanguage(language, error)} className="text-sm">{t(error)}</p>
            <button type="button" onClick={() => setAttempt((previous) => previous + 1)} className="rounded-lg bg-primary px-4 py-3 text-sm text-primary-foreground">
              {t("Try again")}
            </button>
          </div>
        ) : (
          <div role="status" aria-label={t("Loading payment details")} className="mt-6 space-y-4">
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
        )
      ) : (
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-7">
          <section className="rounded-3xl border border-border bg-card p-6 shadow-[0_4px_20px_rgba(86,51,25,0.05)] sm:p-7 lg:col-start-1 lg:row-start-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-muted-foreground">{t("Queue number")}</p>
              <p className="rounded-full bg-muted px-4 py-2 text-xl font-bold tabular-nums text-primary">
                {String(current.order.queueNumber).padStart(3, "0")}
              </p>
            </div>
            <div className="mt-5 rounded-2xl bg-primary p-5 text-primary-foreground">
              <p className="text-sm font-medium">{t("Total")}</p>
              <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">
                {formatPrice(current.order.totalInSen)}
              </p>
            </div>
            <div
              role="status"
              className={`mt-4 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${
                ["confirmed", "preparing", "ready", "completed"].includes(current.order.status)
                  ? "bg-green-100 text-green-800"
                  : ["payment_rejected", "cancelled"].includes(current.order.status)
                    ? "bg-red-100 text-red-800"
                    : "bg-amber-100 text-amber-900"
              }`}
            >
              {["confirmed", "preparing", "ready", "completed"].includes(current.order.status)
                ? <CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0" />
                : <Clock3 aria-hidden="true" className="h-5 w-5 shrink-0" />}
              {t(paymentLabel(current.order.status))}
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              {finished ? t("Order ended") : live ? t("Live status updates") : t("Status refreshes automatically")}
            </p>
            {(current.mode === "test" || current.order.isTest) && (
              <p className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-900">
                {t("Development test — no money should be transferred.")}
              </p>
            )}
          </section>

          <div className="min-w-0 space-y-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            {canSubmit && current.pickupDatePassed && (
              <p role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-medium text-amber-900">
                {language === "ms" ? "Tarikh pengambilan sudah berlalu. Hubungi kedai sebelum membayar. Jika sudah membayar, muat naik resit sedia ada." : "The pickup date has passed. Contact the stall before paying. If you already paid, upload your existing receipt."}
              </p>
            )}
            {canSubmit && current.mode === "live" && current.qrPath && (
              <section className="rounded-3xl border border-border bg-card p-5 shadow-[0_4px_20px_rgba(86,51,25,0.05)] sm:p-7">
                <div className="mx-auto w-fit max-w-full rounded-2xl border border-border bg-white p-4">
                  <Image
                    src={current.qrPath}
                    alt={t("Authorized merchant DuitNow QR code")}
                    width={320}
                    height={320}
                    unoptimized
                    className="h-auto w-full max-w-[320px]"
                  />
                </div>
                <p className="mt-4 break-words text-center text-base font-semibold">
                  {t("Verify recipient:")} {current.merchantName}
                </p>
                <a href={current.qrPath} download className="mt-4 flex min-h-12 w-full items-center justify-center rounded-xl border border-primary px-4 py-3 text-sm font-semibold text-primary transition-colors hover:bg-muted">
                  {t("Save QR image")}
                </a>
                <ol className="mt-5 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-muted-foreground">
                  <li>{t("Open a supported banking or e-wallet app.")}</li>
                  <li>{t("Scan or import the QR image if your app supports it.")}</li>
                  <li>{t("Verify the merchant name and pay the exact amount shown.")}</li>
                  <li>{t("Return here and upload your payment receipt.")}</li>
                </ol>
                <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-900">
                  {t("If you already paid, do not transfer again. Upload your existing receipt.")}
                </p>
              </section>
            )}

            {canSubmit && current.mode === "test" && (
              <div className="rounded-3xl border border-border bg-card p-6 text-center">
                <QrCode className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="mt-3 font-medium">{t("Test receipt upload")}</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {t("Use a dummy JPG or PNG image containing no bank details. No payment is requested.")}
                </p>
              </div>
            )}

            {canSubmit && (
              <form onSubmit={submitReceipt} className="space-y-4 rounded-3xl border border-border bg-card p-5 shadow-[0_4px_20px_rgba(86,51,25,0.05)] sm:p-7">
                <h2 className="flex items-center gap-2 font-serif text-xl font-semibold">
                  <Upload className="h-5 w-5" />
                  {t("Upload receipt")}
                </h2>
                <label className="block text-sm font-medium">
                  {t("Payment receipt")}
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    disabled={uploading}
                    onChange={(event) => {
                      setFile(event.target.files?.[0] ?? null);
                      setNotice("");
                    }}
                    className="mt-2 block min-h-12 w-full min-w-0 rounded-xl border border-input bg-background p-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2 file:font-medium file:text-foreground"
                  />
                </label>
                <p className="text-sm text-muted-foreground">{t("JPG or PNG, maximum 3 MB. Do not include unrelated financial information.")}</p>
                <button
                  type="submit"
                  disabled={!file || uploading}
                  className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 font-semibold text-primary-foreground transition-colors hover:bg-[#4f2e1d] disabled:cursor-not-allowed disabled:opacity-50 motion-safe:active:scale-[0.97]"
                >
                  {uploading && <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" />}
                  {uploading ? t("Submitting...") : t("Submit receipt")}
                </button>
              </form>
            )}

            {current.order.status === "payment_submitted" && (
              <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                <p className="font-semibold">{t("Receipt received")}</p>
                <p className="mt-2">{t("Please wait while the owner verifies the actual transaction. Do not transfer again.")}</p>
              </div>
            )}

            {["confirmed", "preparing", "ready", "completed"].includes(current.order.status) && (
              <div role="status" className="flex items-center gap-3 rounded-2xl border border-green-200 bg-green-50 p-5 text-sm font-medium text-green-800">
                <CheckCircle2 className="h-6 w-6 shrink-0" />
                {current.order.isTest ? t("Test order verification recorded.") : t("Your payment has been verified.")}
              </div>
            )}
            {["completed", "cancelled"].includes(
  current.order.status
) && (
  <div className="space-y-3">
    <button
      type="button"
      onClick={() => {
                    const saved = parseReceipt(getReceiptSnapshot());
                    // Cross-device/history orders need no local receipt to release.
                    // Never clear a different active order.
                    const cleared = saved?.orderId !== current.order.orderId ||
                      clearFinishedOrder(current.order.orderId, current.order.status);

                    if (cleared) {
                      router.push("/#menu");
                    } else {
                      setRestartError(true);
                    }
                  }}
                  className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-primary px-5 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 motion-safe:active:scale-[0.97]"
                >
                  {t("Start new order")}
                </button>

                {restartError && (
                  <p role="alert" className="text-sm text-destructive">
                    {t("Unable to start a new order. Please try again.")}
                  </p>
                )}
             </div>
            )}
            {current.mode === "disabled" && ["awaiting_payment", "payment_rejected"].includes(current.order.status) && (
              <p className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-medium text-amber-900">
                {t("Payment is not enabled. Do not transfer money yet.")}
              </p>
            )}

            {notice && ["awaiting_payment", "payment_rejected", "payment_submitted"].includes(current.order.status) && (
              <p role="status" lang={customerTextLanguage(language, notice)} className="rounded-xl bg-muted p-4 text-sm">{t(notice)}</p>
            )}
          </div>
          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            <OrderProgress
              status={current.order.status}
              isTest={current.order.isTest || current.mode === "test"}
            />
          </div>
        </div>
      )}
    </CustomerShell>
  );
}
