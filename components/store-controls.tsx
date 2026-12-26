"use client";

import { useActionState } from "react";
import { Store, LoaderCircle } from "lucide-react";
import { updateStoreStatus } from "@/app/admin/actions";

type StoreControlsProps = {
  acceptingOrders: boolean;
};

export default function StoreControls({
  acceptingOrders,
}: StoreControlsProps) {
  const [state, formAction, pending] = useActionState(
    updateStoreStatus,
    {
      error: "",
      success: "",
    }
  );

  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-6">
      <div className="flex items-center gap-3">
        <Store className="h-5 w-5 text-primary" />

        <h2 className="font-serif text-2xl font-semibold">
          Store management
        </h2>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <span className="text-sm font-medium">
          Order availability
        </span>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            acceptingOrders
              ? "bg-green-100 text-green-800"
              : "bg-red-100 text-red-800"
          }`}
        >
          {acceptingOrders ? "Enabled" : "Paused"}
        </span>
      </div>

      <div className="mt-5 space-y-3 border-t border-border pt-5 text-sm">
        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">
            Operating hours
          </span>

          <span className="font-medium">
            11:30 AM – 5:30 PM
          </span>
        </div>

        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">
            Weekly closure
          </span>

          <span className="font-medium">
            Friday
          </span>
        </div>
      </div>

      <form action={formAction} className="mt-6">
        <input
          type="hidden"
          name="acceptingOrders"
          value={String(!acceptingOrders)}
        />

        <button
          type="submit"
          disabled={pending}
          className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-medium transition-colors disabled:opacity-60 motion-safe:active:scale-[0.97] ${
            acceptingOrders
              ? "border border-destructive text-destructive hover:bg-destructive/10"
              : "bg-primary text-primary-foreground hover:bg-primary/90"
          }`}
        >
          {pending && (
            <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" />
          )}

          {pending
            ? "Updating..."
            : acceptingOrders
              ? "Pause incoming orders"
              : "Resume normal operating hours"}
        </button>
      </form>

      <p className="mt-3 text-xs text-muted-foreground">
        Resuming orders does not override regular
        operating hours or Friday closures.
      </p>

      {state.error && (
        <p
          role="alert"
          className="mt-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
        >
          {state.error}
        </p>
      )}

      {state.success && (
        <p
          role="status"
          className="mt-4 rounded-lg bg-green-100 p-3 text-sm text-green-800"
        >
          {state.success}
        </p>
      )}
    </section>
  );
}