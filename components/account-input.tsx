import type { ComponentPropsWithoutRef } from "react";

type Props = ComponentPropsWithoutRef<"input"> & {
  label: string;
};

export default function AccountInput({ label, className = "", ...props }: Props) {
  return (
    <label className="block space-y-2 text-sm font-medium">
      <span>{label}</span>
      <input
        {...props}
        className={`h-12 w-full min-w-0 rounded-xl border border-input bg-background px-4 text-base font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 ${className}`}
      />
    </label>
  );
}
