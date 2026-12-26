
"use client";

import { useSyncExternalStore } from "react";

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

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kuala_Lumpur",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(minute * 60000));

  const weekday = parts.find((p) => p.type === "weekday")?.value;
  const hour = Number(parts.find((p) => p.type === "hour")?.value);
  const mins = Number(parts.find((p) => p.type === "minute")?.value);

  const currentTime = hour * 60 + mins;
  const openingTime = 11 * 60 + 30;
  const closingTime = 17 * 60 + 30;

  const isOpen =
    weekday !== "Friday" &&
    currentTime >= openingTime &&
    currentTime < closingTime;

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
