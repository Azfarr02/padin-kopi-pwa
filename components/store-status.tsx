"use client";

import { useLanguage } from "@/hooks/use-language";
import { storeCopy } from "@/lib/menu-i18n";
import { useStoreAvailability } from "@/hooks/use-store-availability";

export default function StoreStatus() {
  const { language } = useLanguage();
  const copy = storeCopy[language];
  const { availability, loading, error } =
    useStoreAvailability();

  if (loading) {
    return (
      <span
        lang={language}
        role="status"
        className="text-sm text-muted-foreground"
      >
        {copy.checking}
      </span>
    );
  }

  if (error || !availability) {
    return (
      <span
        lang={language}
        role="status"
        className="text-sm text-muted-foreground"
      >
        {copy.unavailable}
      </span>
    );
  }

  const isOpen = availability.status === "open";

  const label =
    availability.status === "paused"
      ? copy.paused
      : isOpen
        ? copy.open
        : copy.closed;

  return (
    <div
      lang={language}
      role="status"
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${
        isOpen
          ? "bg-green-100 text-green-800"
          : "bg-red-100 text-red-800"
      }`}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 rounded-full ${
          isOpen
            ? "bg-green-600"
            : "bg-red-600"
        }`}
      />

      {label}
    </div>
  );
}
