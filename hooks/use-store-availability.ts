"use client";

import { useCallback, useEffect, useState } from "react";
import {
  parseStoreAvailability,
  type StoreAvailability,
} from "@/lib/store-availability";

type AvailabilityState = {
  availability: StoreAvailability | null;
  error: string | null;
};

// Requests started together by the homepage's status badge and hours card
// share one fetch. No long-lived cache: today's hours can change at any time.
let inFlight: Promise<StoreAvailability> | null = null;

function fetchStoreAvailability(): Promise<StoreAvailability> {
  if (inFlight) return inFlight;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  inFlight = (async () => {
    const response = await fetch("/api/store-status", {
      cache: "no-store",
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error("Unable to verify store status.");
    }

    const availability = parseStoreAvailability(await response.json());
    if (!availability) throw new Error("Invalid store status.");
    return availability;
  })().finally(() => {
    clearTimeout(timeout);
    inFlight = null;
  });

  return inFlight;
}

export function useStoreAvailability() {
  const [state, setState] = useState<AvailabilityState>({
    availability: null,
    error: null,
  });

  const refresh = useCallback(async () => {
    try {
      const availability = await fetchStoreAvailability();
      setState({ availability, error: null });
      return availability;
    } catch {
      // Fail closed rather than allow ordering with an unverified schedule.
      setState({ availability: null, error: "Unable to verify store status." });
      return null;
    }
  }, []);

  useEffect(() => {
    function checkAvailability() {
      if (document.visibilityState === "visible") void refresh();
    }

    checkAvailability();
    const timer = setInterval(checkAvailability, 30000);
    window.addEventListener("focus", checkAvailability);
    document.addEventListener("visibilitychange", checkAvailability);

    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", checkAvailability);
      document.removeEventListener("visibilitychange", checkAvailability);
    };
  }, [refresh]);

  return {
    availability: state.availability,
    error: state.error,
    loading: state.availability === null && state.error === null,
    refresh,
  };
}
