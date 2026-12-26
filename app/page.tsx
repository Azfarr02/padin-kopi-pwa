"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Clock3,
  ShoppingBag,
  LoaderCircle,
} from "lucide-react";

import { useCart } from "@/hooks/use-cart";
import { useStoreAvailability } from "@/hooks/use-store-availability";
import { formatPrice } from "@/lib/menu";
import { Skeleton } from "@/components/ui/skeleton";

export default function CheckoutPage() {
  const {
    cart,
    total,
    itemCount,
    loading,
    error,
    reload,
  } = useCart();

  const {
    availability,
    loading: storeLoading,
    error: storeError,
    refresh,
  } = useStoreAvailability();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const [pickupMode, setPickupMode] = useState<
    "asap" | "scheduled"
  >("asap");

  const [pickupTime, setPickupTime] = useState("");
  const [message, setMessage] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const storeOpen = availability?.status === "open";
  const slots = availability?.slots ?? [];
  const today = availability?.date ?? "";

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (submitting) return;

    setMessage("");
    setReviewed(false);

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
      const latest = await refresh();

      if (!latest) {
        setMessage("Unable to verify store availability.");
        return;
      }

      if (latest.status !== "open") {
        setMessage("The stall is currently closed.");
        return;
      }

      if (
        pickupMode === "scheduled" &&
        (
          latest.date !== today ||
          !latest.slots.some(
            (slot) => slot.value === pickupTime
          )
        )
      ) {
        setMessage(
          "Please select an available pickup time."
        );
        return;
      }

      setReviewed(true);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main
        aria-busy="true"
        className="mx-auto min-h-svh max-w-2xl px-5 py-8"
      >
        <Link
          href="/#cart"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to cart
        </Link>

        <Skeleton className="mt-6 h-10 w-40" />

        <p
          role="status"
          className="mt-4 text-sm text-muted-foreground"
        >
          Loading order details...
        </p>

        <div className="mt-6 space-y-5">
          <Skeleton className="h-48 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto min-h-svh max-w-2xl px-5 py-8">
        <Link
          href="/#cart"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to cart
        </Link>

        <div className="mt-6 rounded-xl border border-border bg-card p-6">
          <h1 className="font-serif text-2xl font-semibold">
            Unable to load checkout
          </h1>

          <p
            role="alert"
            className="mt-3 text-sm text-muted-foreground"
          >
            {error}
          </p>

          <button
            type="button"
            onClick={reload}
            className="mt-5 rounded-lg bg-primary px-5 py-3 font-medium text-primary-foreground"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-svh max-w-2xl px-5 py-8">
      <Link
        href="/#cart"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to cart
      </Link>

      <h1 className="mt-6 font-serif text-4xl font-semibold">
        Checkout
      </h1>

      <p className="mt-2 text-sm text-muted-foreground">
        Complete your details and select a pickup time.
      </p>

      {storeLoading && (
        <div
          role="status"
          className="mt-6 flex items-center gap-3 rounded-xl border border-border p-4"
        >
          <LoaderCircle className="h-5 w-5 motion-safe:animate-spin" />

          <p className="text-sm">
            Checking store availability...
          </p>
        </div>
      )}

      {storeError && (
        <div
          role="alert"
          className="mt-6 rounded-xl bg-red-50 p-4 text-red-800"
        >
          <p className="font-medium">
            Unable to verify store availability
          </p>

          <p className="mt-1 text-sm">
            Please try again before placing an order.
          </p>

          <button
            type="button"
            onClick={() => void refresh()}
            className="mt-3 text-sm font-semibold underline"
          >
            Try again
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
                ? "Temporarily closed"
                : "Currently closed"}
            </p>

            <p className="mt-1 text-sm">
              {availability.status === "paused"
                ? "We are temporarily not accepting new orders."
                : "Ordering is available from 11:30 AM to 5:30 PM, except Fridays."}
            </p>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        onChange={() => {
          setReviewed(false);
          setMessage("");
        }}
        className="mt-6 space-y-6"
      >
        <fieldset
          disabled={
            !storeOpen ||
            submitting ||
            cart.length === 0
          }
          className="space-y-6 disabled:opacity-60"
        >
          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="font-serif text-2xl font-semibold">
              Customer details
            </h2>

            <div className="mt-5 space-y-4">
              <label className="block text-sm font-medium">
                Full name

                <input
                  type="text"
                  value={name}
                  onChange={(event) =>
                    setName(event.target.value)
                  }
                  autoComplete="name"
                  maxLength={100}
                  required
                  placeholder="Enter your name"
                  className="mt-2 min-h-12 w-full rounded-lg border border-input bg-background px-4"
                />
              </label>

              <label className="block text-sm font-medium">
                Phone number

                <input
                  type="tel"
                  value={phone}
                  onChange={(event) =>
                    setPhone(event.target.value)
                  }
                  autoComplete="tel"
                  maxLength={20}
                  required
                  placeholder="01X-XXXXXXX"
                  className="mt-2 min-h-12 w-full rounded-lg border border-input bg-background px-4"
                />
              </label>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="font-serif text-2xl font-semibold">
              Pickup time
            </h2>

            <p className="mt-2 text-sm text-muted-foreground">
              Same-day pickup only.
            </p>

            <div className="mt-5 space-y-4 text-sm">
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="pickup"
                  checked={pickupMode === "asap"}
                  onChange={() => setPickupMode("asap")}
                  className="h-5 w-5 accent-primary"
                />

                As soon as possible
              </label>

              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="pickup"
                  checked={pickupMode === "scheduled"}
                  onChange={() => setPickupMode("scheduled")}
                  className="h-5 w-5 accent-primary"
                />

                Schedule pickup
              </label>

              {pickupMode === "scheduled" && (
                <label className="block font-medium">
                  Available time

                  <select
                    required
                    value={pickupTime}
                    onChange={(event) =>
                      setPickupTime(event.target.value)
                    }
                    className="mt-2 min-h-12 w-full rounded-lg border border-input bg-background px-4"
                  >
                    <option value="">
                      Select pickup time
                    </option>

                    {slots.map((slot) => (
                      <option
                        key={slot.value}
                        value={slot.value}
                      >
                        {slot.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </section>
        </fieldset>

        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold">
            <ShoppingBag className="h-5 w-5" />
            Order summary
          </h2>

          <p className="mt-2 text-sm text-muted-foreground">
            {itemCount} items
          </p>

          {cart.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              Your cart is empty.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-border">
              {cart.map((item) => (
                <div
                  key={item.id}
                  className="flex justify-between gap-4 py-3"
                >
                  <div>
                    <p className="font-medium">
                      {item.quantity}x {item.product.name}
                    </p>

                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.preferences.lessIce
                        ? "Less ice"
                        : "Normal ice"}
                      {" · "}
                      {item.preferences.lessSweet
                        ? "Less sweet"
                        : "Normal sweet"}
                    </p>
                  </div>

                  <p className="whitespace-nowrap font-medium tabular-nums">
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
            <span className="font-medium">Total</span>

            <span className="text-xl font-bold tabular-nums">
              {formatPrice(total)}
            </span>
          </div>
        </section>

        {message && (
          <p
            role="alert"
            className="text-sm text-red-700"
          >
            {message}
          </p>
        )}

        {reviewed && storeOpen && cart.length > 0 && (
          <div
            role="status"
            className="rounded-xl bg-green-50 p-4 text-sm text-green-800"
          >
            Checkout details validated. Payment integration
            is not available yet. No order has been submitted.
          </div>
        )}

        <button
          type="submit"
          disabled={
            !storeOpen ||
            submitting ||
            cart.length === 0 ||
            (
              pickupMode === "scheduled" &&
              !slots.some(
                (slot) => slot.value === pickupTime
              )
            )
          }
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 motion-safe:active:scale-[0.97]"
        >
          {submitting && (
            <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" />
          )}

          {submitting
            ? "Checking availability..."
            : "Review order"}
        </button>
      </form>
    </main>
  );
}