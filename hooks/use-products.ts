"use client";

import { useEffect, useState } from "react";
import type { Product } from "@/lib/menu";

export function useProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let disposed = false;

    let activeController: AbortController | null = null;

    async function loadProducts() {
      if (activeController || disposed) return;

      const controller = new AbortController();

      activeController = controller;

      const timeout = setTimeout(() => {
        controller.abort();
      }, 8000);

      try {
        const response = await fetch("/api/products", {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Failed to load products.");
        }

        const data = await response.json();

        if (!Array.isArray(data.products)) {
          throw new Error("Invalid product response.");
        }

        if (!disposed) {
          setProducts(data.products);
          setError(null);
          setLoading(false);
        }
      } catch {
        if (!disposed) {
          setProducts([]);
          setError(
            "Unable to load the menu. Please try again."
          );
          setLoading(false);
        }
      } finally {
        clearTimeout(timeout);
        activeController = null;
      }
    }

    function checkProducts() {
      if (document.visibilityState === "visible") {
        void loadProducts();
      }
    }

    void loadProducts();

    const timer = setInterval(checkProducts, 60000);

    window.addEventListener("focus", checkProducts);

    document.addEventListener(
      "visibilitychange",
      checkProducts
    );

    return () => {
      disposed = true;
      activeController?.abort();

      clearInterval(timer);

      window.removeEventListener(
        "focus",
        checkProducts
      );

      document.removeEventListener(
        "visibilitychange",
        checkProducts
      );
    };
  }, [attempt]);

  function reload() {
    setLoading(true);
    setError(null);
    setAttempt((previous) => previous + 1);
  }

  return {
    products,
    loading,
    error,
    reload,
  };
}