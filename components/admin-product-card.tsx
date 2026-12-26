"use client";

import { useActionState } from "react";
import {
  Coffee,
  LoaderCircle,
} from "lucide-react";

import { formatPrice } from "@/lib/menu";
import { updateProductAvailability } from "@/app/admin/products/actions";

type AdminProductCardProps = {
  id: string;
  name: string;
  priceInSen: number;
  available: boolean;
};

export default function AdminProductCard({
  id,
  name,
  priceInSen,
  available,
}: AdminProductCardProps) {
  const [state, formAction, pending] =
    useActionState(updateProductAvailability, {
      error: "",
      success: "",
    });

  return (
    <article className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <Coffee className="h-6 w-6 text-primary" />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="font-medium">
            {name}
          </h3>

          <p className="mt-1 text-sm text-muted-foreground tabular-nums">
            {formatPrice(priceInSen)}
          </p>
        </div>

        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
            available
              ? "bg-green-100 text-green-800"
              : "bg-red-100 text-red-800"
          }`}
        >
          {available ? "Available" : "Sold out"}
        </span>
      </div>

      <form action={formAction} className="mt-5">
        <input
          type="hidden"
          name="productId"
          value={id}
        />

        <input
          type="hidden"
          name="available"
          value={String(!available)}
        />

        <button
          type="submit"
          disabled={pending}
          className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition-colors disabled:opacity-60 motion-safe:active:scale-[0.97] ${
            available
              ? "border border-destructive text-destructive hover:bg-destructive/10"
              : "bg-primary text-primary-foreground hover:bg-primary/90"
          }`}
        >
          {pending && (
            <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" />
          )}

          {pending
            ? "Updating..."
            : available
              ? "Mark as sold out"
              : "Mark as available"}
        </button>
      </form>

      {state.error && (
        <p
          role="alert"
          className="mt-3 text-sm text-destructive"
        >
          {state.error}
        </p>
      )}

      {state.success && (
        <p
          role="status"
          className="mt-3 text-sm text-green-700 dark:text-green-400"
        >
          {state.success}
        </p>
      )}
    </article>
  );
}