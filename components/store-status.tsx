
"use client";

import { useSyncExternalStore } from "react";
import { isStoreOpen } from "@/lib/store-hours";

function subscribe(callback: () => void) {
  const timer = setInterval(callback, 10000);

  return () => clearInterval(timer);
}

function getSnapshot() {
  return Math.floor(Date.now() / 60000);
}

function getServerSnapshot() {
  return null;
}

export default function StoreStatus() {
  const minute = useSyncExternalStore<number | null>(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  if (minute === null) {
    return (
      <span className="text-sm text-muted-foreground">
        Checking store status...
      </span>
    );
  }

  const isOpen = isStoreOpen(new Date(minute * 60000));

  return (
    <div
      role="status"
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${
        isOpen
          ? "bg-green-100 text-green-800"
          : "bg-red-100 text-red-800"
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          isOpen ? "bg-green-600" : "bg-red-600"
        }`}
      />

      {isOpen ? "Open now" : "Currently closed"}
    </div>
  );
}
