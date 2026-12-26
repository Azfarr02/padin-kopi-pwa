"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

type StoreAvailability = {
  status: "open" | "closed" | "paused";
  date: string;
  slots: {
    value: string;
    label: string;
  }[];
};

type AvailabilityState = {
  availability: StoreAvailability | null;
  error: string | null;
};

async function fetchStoreAvailability(): Promise<StoreAvailability> {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 8000);

  try {
    const response = await fetch("/api/store-status", {
      cache: "no-store",
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error("Unable to verify store status.");
    }

    const data = await response.json();

    if (
      !["open", "closed", "paused"].includes(data.status) ||
      typeof data.date !== "string" ||
      !Array.isArray(data.slots)
    ) {
      throw new Error("Invalid store status.");
    }

    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export function useStoreAvailability() {
  const [state, setState] = useState<AvailabilityState>({
    availability: null,
    error: null,
  });

  const inFlight = useRef<
    Promise<StoreAvailability | null> | null
  >(null);

  const refresh = useCallback(() => {
    if (inFlight.current) {
      return inFlight.current;
    }

    const request = fetchStoreAvailability()
      .then((availability) => {
        setState({
          availability,
          error: null,
        });

        return availability;
      })
      .catch(() => {
        setState({
          availability: null,
          error: "Unable to verify store status.",
        });

        return null;
      })
      .finally(() => {
        inFlight.current = null;
      });

    inFlight.current = request;

    return request;
  }, []);

  useEffect(() => {
    function checkAvailability() {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    }

    checkAvailability();

    const timer = setInterval(
      checkAvailability,
      30000
    );

    window.addEventListener(
      "focus",
      checkAvailability
    );

    document.addEventListener(
      "visibilitychange",
      checkAvailability
    );

    return () => {
      clearInterval(timer);

      window.removeEventListener(
        "focus",
        checkAvailability
      );

      document.removeEventListener(
        "visibilitychange",
        checkAvailability
      );
    };
  }, [refresh]);

  return {
    availability: state.availability,
    error: state.error,
    loading:
      state.availability === null &&
      state.error === null,
    refresh,
  };
}