"use client";

import {
  useMemo,
  useSyncExternalStore,
} from "react";

import { useProducts } from "@/hooks/use-products";

import {
  addCartItem,
  updateQuantity,
  calculateTotal,
  reconcileCart,
} from "@/lib/cart";

import type { Product } from "@/lib/menu";
import type {
  CartItem,
  DrinkPreferences,
} from "@/lib/cart";

const STORAGE_KEY = "padin-coffee-cart";
const CART_EVENT = "padin-cart-updated";
const EMPTY_CART = "[]";

let fallbackCart = EMPTY_CART;
let storageUnavailable = false;

function getSnapshot(): string {
  if (storageUnavailable) return fallbackCart;

  try {
    return (
      localStorage.getItem(STORAGE_KEY) ?? EMPTY_CART
    );
  } catch {
    return fallbackCart;
  }
}

function getServerSnapshot(): string {
  return EMPTY_CART;
}

function subscribe(callback: () => void) {
  window.addEventListener(CART_EVENT, callback);
  window.addEventListener("storage", callback);

  return () => {
    window.removeEventListener(CART_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function saveCart(cart: CartItem[]) {
  const value = JSON.stringify(cart);

  fallbackCart = value;

  try {
    localStorage.setItem(STORAGE_KEY, value);
    storageUnavailable = false;
  } catch {
    storageUnavailable = true;
  }

  window.dispatchEvent(new Event(CART_EVENT));
}

export function useCart() {
  const {
    products,
    loading,
    error,
    reload,
  } = useProducts();

  const snapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const cart = useMemo(() => {
    if (loading || error) return [];

    return reconcileCart(snapshot, products);
  }, [snapshot, products, loading, error]);

  const unavailableItems = useMemo(
    () =>
      cart.filter(
        (item) => !item.product.available
      ),
    [cart]
  );

  const hasUnavailableItems =
    unavailableItems.length > 0;

  function add(
    product: Product,
    preferences: DrinkPreferences
  ) {
    if (loading || error) return;

    const current = products.find(
      (entry) => entry.id === product.id
    );

    if (!current || !current.available) return;

    saveCart(
      addCartItem(
        reconcileCart(getSnapshot(), products),
        current,
        preferences
      )
    );
  }

  function changeQuantity(
    id: string,
    change: number
  ) {
    if (loading || error) return;

    const currentCart = reconcileCart(
      getSnapshot(),
      products
    );

    const item = currentCart.find(
      (entry) => entry.id === id
    );

    if (!item) return;

    if (change > 0 && !item.product.available) {
      return;
    }

    saveCart(
      updateQuantity(currentCart, id, change)
    );
  }

  function remove(id: string) {
    if (loading || error) return;

    saveCart(
      reconcileCart(
        getSnapshot(),
        products
      ).filter((item) => item.id !== id)
    );
  }

  function clear() {
    saveCart([]);
  }

  async function verifyCart(): Promise<string | null> {
    const originalSnapshot = getSnapshot();

    if (originalSnapshot !== snapshot) {
      return "Your cart has changed. Please review it again.";
    }

    const controller = new AbortController();

    const timeout = setTimeout(() => {
      controller.abort();
    }, 8000);

    try {
      const response = await fetch("/api/products", {
        cache: "no-store",
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error("Unable to verify products.");
      }

      const data = await response.json();

      if (!Array.isArray(data.products)) {
        throw new Error("Invalid product response.");
      }

      if (getSnapshot() !== originalSnapshot) {
        return "Your cart has changed. Please review it again.";
      }

      const latestCart = reconcileCart(
        originalSnapshot,
        data.products
      );

      if (
        latestCart.length === 0 ||
        latestCart.some(
          (item) => !item.product.available
        )
      ) {
        reload();

        return "Some products are no longer available. Please review your cart.";
      }

      const cartChanged =
        latestCart.length !== cart.length ||
        latestCart.some(
          (item, index) =>
            item.id !== cart[index]?.id ||
            item.quantity !== cart[index]?.quantity ||
            item.product.priceInSen !==
              cart[index]?.product.priceInSen
        );

      if (cartChanged) {
        reload();

        return "Your product details or prices have changed. Please review your cart.";
      }

      return null;
    } catch {
      return "Unable to verify your cart. Please try again.";
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    products,
    loading,
    error,
    reload,
    cart,
    unavailableItems,
    hasUnavailableItems,
    verifyCart,
    add,
    changeQuantity,
    remove,
    clear,
    itemCount: cart.reduce(
      (count, item) => count + item.quantity,
      0
    ),
    total: calculateTotal(cart),
  };
}