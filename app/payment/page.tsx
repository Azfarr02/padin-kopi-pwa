"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, CheckCircle2, Clock3, LoaderCircle, Upload, QrCode } from "lucide-react";
import { formatPrice } from "@/lib/menu";
import { useLanguage } from "@/hooks/use-language";
import LanguageSwitcher from "@/components/language-switcher";
import { customerText, customerTextLanguage } from "@/lib/customer-i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrderRealtime } from "@/hooks/use-order-realtime";
import OrderProgress from "@/components/order-progress";
import {
  getReceiptSnapshot,
  getServerReceiptSnapshot,
  subscribeReceipt,
  parseReceipt,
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

export default function PaymentPage() {
  const { language } = useLanguage();
  const t = (text: string) => customerText(language, text);

  const rawReceipt = useSyncExternalStore(
    subscribeReceipt,
    getReceiptSnapshot,
    getServerReceiptSnapshot
  );

  const receipt = parseReceipt(rawReceipt);
  const orderId = receipt?.orderId;
  const requestId = receipt?.requestId;

  const [info, setInfo] = useState<PaymentInfo | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const onOrderChange = useCallback(() => {
    setAttempt((previous) => previous + 1);
  }, []);

  const finished = info?.order.orderId === orderId &&
    ["completed", "cancelled"].includes(info?.order.status ?? "");

  const live = useOrderRealtime(
    "customer",
    onOrderChange,
    Boolean(orderId && requestId) && !finished
  );

  useEffect(() => {
    if (!orderId || !requestId || finished) return;

    let disposed = false;
    let active: AbortController | null = null;

    async function load() {
      if (active || disposed || !orderId || !requestId) return;

      const controller = new AbortController();
      active = controller;
      const timeout = setTimeout(() => controller.abort(), 8000);

      try {
        const response = await fetch("/api/payments", {
          cache: "no-store",
          signal: controller.signal,
          headers: {
            "x-order-id": orderId,
            "x-order-request-id": requestId,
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
  }, [orderId, requestId, attempt, live, finished]);

  const current = info?.order.orderId === orderId ? info : null;

  const canSubmit = !!current &&
    current.mode !== "disabled" &&
    ["awaiting_payment", "payment_rejected"].includes(current.order.status);

  async function submitReceipt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (uploading || !canSubmit || !file || !orderId || !requestId) return;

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
          "x-order-request-id": requestId,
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

  if (!receipt) {
    return (
      <main lang={language} className="mx-auto min-h-svh max-w-lg px-5 py-12">
        <div className="mb-4 flex justify-end"><LanguageSwitcher /></div>
        <h1 className="font-serif text-3xl font-semibold">{t("No order found")}</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {t("Open this page from the checkout in the same browser tab where you placed your order.")}
        </p>
        <Link href="/" className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 text-primary-foreground">
          {t("Back to menu")}
        </Link>
      </main>
    );
  }

  return (
    <main lang={language} className="mx-auto min-h-svh max-w-lg px-5 py-8">
      <div className="mb-4 flex justify-end"><LanguageSwitcher /></div>
      <Link href="/checkout" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />
        {t("Back to order")}
      </Link>

      <h1 className="mt-6 font-serif text-3xl font-semibold">{t("DuitNow QR payment")}</h1>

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
        <>
          <section className="mt-6 rounded-2xl border border-border bg-card p-6 text-center">
            <p className="text-sm text-muted-foreground">
              {t("Queue")} {String(current.order.queueNumber).padStart(3, "0")}
            </p>
            <p className="mt-3 text-3xl font-bold tabular-nums">
              {formatPrice(current.order.totalInSen)}
            </p>
            <div role="status" className="mt-4 flex items-center justify-center gap-2 text-sm font-medium">
              <Clock3 className="h-4 w-4" />
              {t(paymentLabel(current.order.status))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {finished ? t("Order ended") : live ? t("Live status updates") : t("Status refreshes automatically")}
            </p>
            {(current.mode === "test" || current.order.isTest) && (
              <p className="mt-3 rounded-md bg-amber-100 p-2 text-xs font-semibold text-amber-900">
                {t("Development test — no money should be transferred.")}
              </p>
            )}
          </section>

          <OrderProgress
            status={current.order.status}
            isTest={current.order.isTest || current.mode === "test"}
          />

          {canSubmit && current.mode === "live" && current.qrPath && (
            <section className="mt-5 rounded-2xl border border-border bg-card p-5">
              <div className="mx-auto w-fit max-w-full rounded-lg bg-white p-4">
                <Image
                  src={current.qrPath}
                  alt={t("Authorized merchant DuitNow QR code")}
                  width={320}
                  height={320}
                  unoptimized
                  className="h-auto w-full max-w-[320px]"
                />
              </div>
              <p className="mt-4 text-center text-sm font-medium">
                {t("Verify recipient:")} {current.merchantName}
              </p>
              <a href={current.qrPath} download className="mt-4 block text-center text-sm font-semibold underline underline-offset-4">
                {t("Save QR image")}
              </a>
              <ol className="mt-5 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
                <li>{t("Open a supported banking or e-wallet app.")}</li>
                <li>{t("Scan or import the QR image if your app supports it.")}</li>
                <li>{t("Verify the merchant name and pay the exact amount shown.")}</li>
                <li>{t("Return here and upload your payment receipt.")}</li>
              </ol>
              <p className="mt-4 text-xs text-muted-foreground">
                {t("If you already paid, do not transfer again. Upload your existing receipt.")}
              </p>
            </section>
          )}

          {canSubmit && current.mode === "test" && (
            <div className="mt-5 rounded-xl border border-border p-5 text-center">
              <QrCode className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-3 font-medium">{t("Test receipt upload")}</p>
              <p className="mt-2 text-sm text-muted-foreground">
                {t("Use a dummy JPG or PNG image containing no bank details. No payment is requested.")}
              </p>
            </div>
          )}

          {canSubmit && (
            <form onSubmit={submitReceipt} className="mt-5 space-y-4 rounded-2xl border border-border bg-card p-5">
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
                  className="mt-2 block w-full rounded-lg border border-input bg-background p-3 text-sm"
                />
              </label>
              <p className="text-xs text-muted-foreground">{t("JPG or PNG, maximum 3 MB. Do not include unrelated financial information.")}</p>
              <button
                type="submit"
                disabled={!file || uploading}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-medium text-primary-foreground disabled:opacity-50"
              >
                {uploading && <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" />}
                {uploading ? t("Submitting...") : t("Submit receipt")}
              </button>
            </form>
          )}

          {current.order.status === "payment_submitted" && (
            <div role="status" className="mt-5 rounded-xl bg-amber-50 p-5 text-sm text-amber-900">
              <p className="font-semibold">{t("Receipt received")}</p>
              <p className="mt-2">{t("Please wait while the owner verifies the actual transaction. Do not transfer again.")}</p>
            </div>
          )}

          {["confirmed", "preparing", "ready", "completed"].includes(current.order.status) && (
            <div role="status" className="mt-5 flex items-center gap-3 rounded-xl bg-green-50 p-5 text-sm text-green-800">
              <CheckCircle2 className="h-6 w-6 shrink-0" />
              {current.order.isTest ? t("Test order verification recorded.") : t("Your payment has been verified.")}
            </div>
          )}

          {current.mode === "disabled" && ["awaiting_payment", "payment_rejected"].includes(current.order.status) && (
            <p className="mt-5 rounded-xl border border-border p-5 text-sm">
              {t("Payment is not enabled. Do not transfer money yet.")}
            </p>
          )}

          {notice && ["awaiting_payment", "payment_rejected", "payment_submitted"].includes(current.order.status) && (
            <p role="status" lang={customerTextLanguage(language, notice)} className="mt-4 rounded-lg bg-muted p-3 text-sm">{t(notice)}</p>
          )}
        </>
      )}
    </main>
  );
}
