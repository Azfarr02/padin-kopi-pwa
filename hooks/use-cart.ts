
"use client";

import { useSyncExternalStore } from "react";
import {
  addCartItem,
  updateQuantity,
  calculateTotal,
  getCartItemId,
} from "@/lib/cart";
import { products } from "@/lib/menu";
import type { Product } from "@/lib/menu";
import type { CartItem, DrinkPreferences } from "@/lib/cart";

const STORAGE_KEY = "padin-coffee-cart";
const CART_EVENT = "padin-cart-updated";
const EMPTY_CART = "[]";

let fallbackCart = EMPTY_CART;
let storageUnavailable = false;

function getSnapshot(): string {
  if (storageUnavailable) return fallbackCart;

  try {
    return localStorage.getItem(STORAGE_KEY) ?? EMPTY_CART;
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

function parseCart(value: string): CartItem[] {
  try {
    const stored = JSON.parse(value);

    if (!Array.isArray(stored)) return [];

    return stored.flatMap((item) => {
      if (
        !item ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        typeof item.preferences?.lessIce !== "boolean" ||
        typeof item.preferences?.lessSweet !== "boolean"
      ) {
        return [];
      }

      const product = products.find(
        (entry) => entry.id === item.product?.id
      );

      if (!product || !product.available) return [];

      return [{
        id: getCartItemId(product.id, item.preferences),
        product,
        preferences: item.preferences,
        quantity: item.quantity,
      }];
    });
  } catch {
    return [];
  }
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
  const snapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const cart = parseCart(snapshot);

  function add(product: Product, preferences: DrinkPreferences) {
    if (!product.available) return;

    saveCart(
      addCartItem(parseCart(getSnapshot()), product, preferences)
    );
  }

  function changeQuantity(id: string, change: number) {
    saveCart(
      updateQuantity(parseCart(getSnapshot()), id, change)
    );
  }

  function remove(id: string) {
    saveCart(
      parseCart(getSnapshot()).filter(
        (item) => item.id !== id
      )
    );
  }

  function clear() {
    saveCart([]);
  }

  return {
    cart,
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
