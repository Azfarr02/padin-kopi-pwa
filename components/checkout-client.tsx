"use client";

import { useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Clock3,
  ShoppingBag,
  LoaderCircle,
  CheckCircle2,
} from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { useStoreAvailability } from "@/hooks/use-store-availability";
import { formatTodayHours } from "@/lib/store-availability";
import { formatPrice } from "@/lib/menu";
import { useLanguage } from "@/hooks/use-language";
import CustomerShell from "@/components/customer-shell";
import { customerText, customerTextLanguage, pickupLabel } from "@/lib/customer-i18n";
import { menuCopy } from "@/lib/menu-i18n";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getReceiptSnapshot,
  getServerReceiptSnapshot,
  subscribeReceipt,
  parseReceipt,
  submitOrder,
  OrderRejectedError,
  type OrderDraft,
} from "@/lib/order-request";


export default function CheckoutClient({ customerId, name, phone }: { customerId: string; name: string; phone: string }) {
  const { language } = useLanguage();
  const t = (text: string) => customerText(language, text);

  const {
    cart,
    total,
    itemCount,
    loading,
    error,
    reload,
    hasUnavailableItems,
    verifyCart,
    clear,
  } = useCart();

  const {
    availability,
    loading: storeLoading,
    error: storeError,
    refresh,
  } = useStoreAvailability();

  const savedReceipt = useSyncExternalStore(
    subscribeReceipt,
    getReceiptSnapshot,
    getServerReceiptSnapshot
  );

  const receipt = parseReceipt(savedReceipt);


  const [pickupMode, setPickupMode] = useState<
    "asap" | "scheduled"
  >("asap");

  const [pickupTime, setPickupTime] = useState("");
  const [message, setMessage] = useState("");
  const [reviewedKey, setReviewedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const storeOpen = availability?.status === "open";
  const slots = availability?.slots ?? [];
  const today = availability?.date ?? "";

  const reviewKey = JSON.stringify({
    date: today,
    hours: availability?.hours ?? null,
    name,
    phone,
    pickupMode,
    pickupTime,
    items: cart.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      price: item.product.priceInSen,
    })),
  });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting) return;

    const placingOrder = reviewedKey === reviewKey;
    setMessage("");

    if (!placingOrder) setReviewedKey(null);

    if (receipt) return;

    if (loading || error) {
      setMessage("Please wait until your cart is loaded.");
      return;
    }

    if (!storeOpen) {
      setMessage("The stall is not accepting orders.");
      return;
    }

    if (cart.length === 0) {
      setMessage("Your cart is empty.");
      return;
    }

    if (hasUnavailableItems) {
      setMessage(
        "Please remove unavailable products from your cart."
      );
      return;
    }

    if (name.trim().length < 2) {
      setMessage("Please enter a valid name.");
      return;
    }

    const normalizedPhone = phone.replace(/[\s-]/g, "");

    if (!/^\+?\d{8,15}$/.test(normalizedPhone)) {
      setMessage("Please enter a valid phone number.");
      return;
    }

    setSubmitting(true);

    try {
      if (placingOrder) {
        const draft: OrderDraft = {
          customerName: name.trim(),
          customerPhone: normalizedPhone,
          orderDate: today,
          pickupMode,
          pickupTime: pickupMode === "scheduled" ? pickupTime : null,
          items: cart.map((item) => ({
            slug: item.product.id,
            quantity: item.quantity,
            lessIce: item.preferences.lessIce,
            lessSweet: item.preferences.lessSweet,
            expectedPriceInSen: item.product.priceInSen,
          })),
        };

        await submitOrder(draft, customerId);

        // Clear only after a confirmed receipt has been saved.
        clear();
        return;
      }

      const [latest, cartError] = await Promise.all([
        refresh(),
        verifyCart(),
      ]);

      if (cartError) {
        setMessage(cartError);
        return;
      }

      if (!latest) {
        setMessage("Unable to verify store availability.");
        return;
      }

      if (latest.status !== "open") {
        setMessage("The stall is currently closed.");
        return;
      }

      if (
        latest.date !== today ||
        (
          pickupMode === "scheduled" &&
          !latest.slots.some((slot) => slot.value === pickupTime)
        )
      ) {
        setMessage(
          "Please review your pickup time and try again."
        );
        return;
      }

      setReviewedKey(reviewKey);
    } catch (error) {
      if (error instanceof OrderRejectedError) {
        setReviewedKey(null);
        reload();
        void refresh();
      }

      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to confirm your order. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (receipt) {
    return (
      <CustomerShell language={language}>
        <div className="rounded-3xl border border-border bg-card p-6 text-center shadow-[0_8px_30px_rgba(86,51,25,0.06)] sm:p-8">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-green-100 text-green-800"><CheckCircle2 aria-hidden="true" className="h-9 w-9" /></div>
          <h1 className="mt-5 font-serif text-3xl font-semibold">
            {t("Order created")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("Your order has been saved. View payment for its current status.")}
          </p>
          <div className="mt-6 rounded-2xl border border-border bg-muted p-6">
            <p className="text-sm text-muted-foreground">{t("Queue number")}</p>
            <p className="mt-2 text-5xl font-bold tabular-nums">
              {String(receipt.queueNumber).padStart(3, "0")}
            </p>
            <p className="mt-4 text-sm font-medium">
              {t("Total:")} {formatPrice(receipt.totalInSen)}
            </p>
          </div>
          <p className="mt-4 wrap-break-word text-xs text-muted-foreground">
            {t("Order ID:")} {receipt.orderId}
          </p>
          <Link
            href="/payment"
            className="mt-6 flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-5 py-3 font-medium text-primary-foreground motion-safe:active:scale-[0.97]"
          >
            {t("View payment")}
          </Link>
          <Link
            href="/"
            className="mt-4 inline-block text-sm text-muted-foreground hover:text-foreground"
          >
            {t("Back to menu")}
          </Link>
        </div>
      </CustomerShell>
    );
  }

  if (loading) {
    return (
      <CustomerShell language={language} busy>
        <Link
          href="/#cart"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-muted-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("Back to cart")}
        </Link>

        <Skeleton className="mt-6 h-10 w-40" />

        <p
          role="status"
          className="mt-4 text-sm text-muted-foreground"
        >
          {t("Loading order details...")}
        </p>

        <div className="mt-6 space-y-5">
          <Skeleton className="h-48 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
      </CustomerShell>
    );
  }

  if (error) {
    return (
      <CustomerShell language={language}>
        <Link
          href="/#cart"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-muted-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("Back to cart")}
        </Link>

        <div className="mt-6 rounded-xl border border-border bg-card p-6">
          <h1 className="font-serif text-2xl font-semibold">
            {t("Unable to load checkout")}
          </h1>

          <p
            role="alert"
            lang={customerTextLanguage(language, error)}
            className="mt-3 text-sm text-muted-foreground"
          >
            {t(error)}
          </p>

          <button
            type="button"
            onClick={reload}
            className="mt-5 rounded-lg bg-primary px-5 py-3 font-medium text-primary-foreground"
          >
            {t("Try again")}
          </button>
        </div>
      </CustomerShell>
    );
  }

  return (
    <CustomerShell language={language} wide>
      <Link
        href="/#cart"
        className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("Back to cart")}
      </Link>

      <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
        {t("Checkout")}
      </h1>

      <p className="mt-2 text-sm text-muted-foreground">
        {t("Complete your details and select a pickup time.")}
      </p>

      {storeLoading && (
        <div
          role="status"
          className="mt-6 flex items-center gap-3 rounded-xl border border-border p-4"
        >
          <LoaderCircle className="h-5 w-5 motion-safe:animate-spin" />
          <p className="text-sm">{t("Checking store availability...")}</p>
        </div>
      )}

      {storeError && (
        <div
          role="alert"
          className="mt-6 rounded-xl bg-red-50 p-4 text-red-800"
        >
          <p className="font-medium">
            {t("Unable to verify store availability")}
          </p>
          <p className="mt-1 text-sm">
            {t("Please try again before reviewing your order.")}
          </p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="mt-3 text-sm font-semibold underline"
          >
            {t("Try again")}
          </button>
        </div>
      )}

      {availability && !storeOpen && (
        <div
          role="status"
          className="mt-6 flex items-start gap-3 rounded-xl bg-red-50 p-4 text-red-800"
        >
          <Clock3 className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-medium">
              {availability.status === "paused"
                ? t("Temporarily closed")
                : t("Currently closed")}
            </p>
            <p className="mt-1 text-sm">
              {availability.status === "paused"
                ? t("We are temporarily not accepting new orders.")
                : formatTodayHours(availability.hours, language)}
            </p>
          </div>
        </div>
      )}

      {hasUnavailableItems && (
        <div
          role="alert"
          className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800"
        >
          <p className="font-semibold">
            {t("Some products are unavailable.")}
          </p>
          <p className="mt-1">
            {t("Please remove unavailable drinks from your cart before continuing.")}
          </p>
          <Link
            href="/#cart"
            className="mt-3 inline-block font-medium underline underline-offset-4"
          >
            {t("Return to cart")}
          </Link>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        onChange={() => {
          setReviewedKey(null);
          setMessage("");
        }}
        className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,370px)] lg:gap-7"
      >
        <fieldset
          disabled={
            !storeOpen ||
            submitting ||
            hasUnavailableItems ||
            cart.length === 0
          }
          className="min-w-0 space-y-5 disabled:opacity-60"
        >
          <section className="rounded-3xl border border-border bg-card p-5 shadow-[0_4px_20px_rgba(86,51,25,0.04)] sm:p-6">
            <h2 className="font-serif text-2xl font-semibold">
              {t("Customer details")}
            </h2>

            <div className="mt-5 space-y-4">
              <label className="block text-sm font-medium">
                {t("Full name")}

                <input
                  type="text"
                  value={name}
                  readOnly
                  autoComplete="name"
                  maxLength={100}
                  required
                  placeholder={t("Enter your name")}
                  className="mt-2 min-h-12 w-full rounded-xl border border-input bg-background px-4 text-base focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                />
              </label>

              <label className="block text-sm font-medium">
                {t("Phone number")}

                <input
                  type="tel"
                  value={phone}
                  readOnly
                  autoComplete="tel"
                  maxLength={20}
                  required
                  placeholder="01X-XXXXXXX"
                  className="mt-2 min-h-12 w-full rounded-xl border border-input bg-background px-4 text-base focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                />
              </label>
              <p className="text-xs text-muted-foreground">
                {language === "ms" ? "Maklumat daripada akaun anda." : "Details from your account."}{" "}
                <Link href="/account?next=/checkout" className="font-semibold text-primary underline underline-offset-4">
                  {language === "ms" ? "Kemas kini profil" : "Edit profile"}
                </Link>
              </p>
            </div>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5 shadow-[0_4px_20px_rgba(86,51,25,0.04)] sm:p-6">
            <h2 className="font-serif text-2xl font-semibold">
              {t("Pickup time")}
            </h2>

            <p className="mt-2 text-sm text-muted-foreground">
              {t("Same-day pickup only.")}
            </p>
            {availability && (
              <p className="mt-1 text-sm text-muted-foreground">
                {language === "ms" ? "Waktu hari ini: " : "Today's hours: "}
                {formatTodayHours(availability.hours, language)}
              </p>
            )}

            <div className="mt-5 space-y-4 text-sm">
              <label className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border p-4 font-medium transition-colors ${pickupMode === "asap" ? "border-primary bg-primary/10" : "border-border bg-background"}`}>
                <input
                  type="radio"
                  name="pickup"
                  checked={pickupMode === "asap"}
                  onChange={() => setPickupMode("asap")}
                  className="h-5 w-5 accent-primary"
                />

                {t("As soon as possible")}
              </label>

              <label className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border p-4 font-medium transition-colors ${pickupMode === "scheduled" ? "border-primary bg-primary/10" : "border-border bg-background"}`}>
                <input
                  type="radio"
                  name="pickup"
                  checked={pickupMode === "scheduled"}
                  onChange={() =>
                    setPickupMode("scheduled")
                  }
                  className="h-5 w-5 accent-primary"
                />

                {t("Schedule pickup")}
              </label>

              {pickupMode === "scheduled" && (
                <label className="block font-medium">
                  {t("Available time")}

                  <select
                    required
                    value={pickupTime}
                    onChange={(event) =>
                      setPickupTime(event.target.value)
                    }
                    className="mt-2 min-h-12 w-full rounded-xl border border-input bg-background px-4 text-base focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <option value="">
                      {t("Select pickup time")}
                    </option>

                    {slots.map((slot) => (
                      <option
                        key={slot.value}
                        value={slot.value}
                      >
                        {pickupLabel(language, slot)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </section>
        </fieldset>

        <div className="min-w-0 space-y-4">
          <section className="rounded-3xl border border-border bg-card p-5 shadow-[0_4px_20px_rgba(86,51,25,0.04)] sm:p-6">
            <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold">
              <ShoppingBag className="h-5 w-5" />
              {t("Order summary")}
            </h2>

            <p className="mt-2 text-sm text-muted-foreground">
              {menuCopy[language].itemCount(itemCount)}
            </p>

            {cart.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">
                {t("Your cart is empty.")}
              </p>
            ) : (
              <div className="mt-4 divide-y divide-border">
                {cart.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 py-4"
                  >
                    <div className="min-w-0">
                      <p className="wrap-break-word font-medium">
                        {item.quantity}x {item.product.name}
                      </p>

                      {!item.product.available && (
                        <span className="mt-1 inline-block rounded-full bg-red-100 px-2 py-1 text-xs font-medium text-red-800">
                          {t("Sold out")}
                        </span>
                      )}

                      <p className="mt-1 text-sm text-muted-foreground">
                        {item.preferences.lessIce
                          ? t("Less ice")
                          : t("Normal ice")}

                        {" · "}

                        {item.preferences.lessSweet
                          ? t("Less sweet")
                          : t("Normal sweet")}
                      </p>
                    </div>

                    <p className="shrink-0 whitespace-nowrap font-medium tabular-nums">
                      {formatPrice(
                        item.product.priceInSen *
                          item.quantity
                      )}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex justify-between border-t border-border pt-4">
              <span className="font-medium">{t("Total")}</span>

              <span className="text-2xl font-bold tabular-nums text-primary">
                {formatPrice(total)}
              </span>
            </div>
          </section>

          {message && (
            <p
              role="alert"
              lang={customerTextLanguage(language, message)}
              className="rounded-xl bg-red-50 p-4 text-sm font-medium text-red-800"
            >
              {t(message)}
            </p>
          )}

          {reviewedKey === reviewKey &&
            storeOpen &&
            !hasUnavailableItems &&
            cart.length > 0 &&
            (pickupMode !== "scheduled" ||
              slots.some((slot) => slot.value === pickupTime)) && (
            <div
              role="status"
              className="rounded-xl bg-green-50 p-4 text-sm text-green-800"
            >
              {t("Checkout details validated. Select Place order to save your order. No payment will be collected yet.")}
            </div>
          )}

          <button
            type="submit"
            disabled={
              !storeOpen ||
              submitting ||
              hasUnavailableItems ||
              cart.length === 0 ||
              (pickupMode === "scheduled" &&
                !slots.some(
                  (slot) => slot.value === pickupTime
                ))
            }
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 font-semibold text-primary-foreground transition-colors hover:bg-[#4f2e1d] disabled:cursor-not-allowed disabled:opacity-50 motion-safe:active:scale-[0.97]"
          >
            {submitting && (
              <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" />
            )}
            {submitting
              ? t("Processing...")
              : reviewedKey === reviewKey
                ? t("Place order")
                : t("Review order")}
          </button>
        </div>
      </form>
    </CustomerShell>
  );
}
