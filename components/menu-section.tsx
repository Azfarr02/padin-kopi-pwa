
"use client";

import { useState } from "react";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { products, formatPrice } from "@/lib/menu";
import type { Product } from "@/lib/menu";
import {
  addCartItem,
  calculateTotal,
  updateQuantity,
} from "@/lib/cart";
import type {
  CartItem,
  DrinkPreferences,
} from "@/lib/cart";
import ProductCard from "./product-card";

export default function MenuSection() {
  const [cart, setCart] = useState<CartItem[]>([]);

  const itemCount = cart.reduce(
    (count, item) => count + item.quantity,
    0
  );

  function handleAdd(
    product: Product,
    preferences: DrinkPreferences
  ) {
    if (!product.available) return;

    setCart((previous) =>
      addCartItem(previous, product, preferences)
    );
  }

  function handleQuantity(id: string, change: number) {
    setCart((previous) =>
      updateQuantity(previous, id, change)
    );
  }

  return (
    <section id="menu" className="scroll-mt-6 py-12">
      <h2 className="font-serif text-3xl font-semibold">
        Our menu
      </h2>

      <p className="mt-2 text-sm text-muted-foreground">
        Sample menu for development.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onAdd={handleAdd}
          />
        ))}
      </div>

      <div className="mt-8 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold">
            <ShoppingBag className="h-5 w-5" />
            Your cart
          </h2>

          <span
            aria-live="polite"
            className="text-sm text-muted-foreground"
          >
            {itemCount} items
          </span>
        </div>

        {cart.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Your cart is empty.
          </p>
        ) : (
          <>
            <div className="mt-5 divide-y divide-border">
              {cart.map((item) => (
                <div key={item.id} className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-medium">
                        {item.product.name}
                      </h3>

                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.preferences.lessIce
                          ? "Less ice"
                          : "Normal ice"}
                        {" · "}
                        {item.preferences.lessSweet
                          ? "Less sweet"
                          : "Normal sweet"}
                      </p>
                    </div>

                    <p className="font-medium tabular-nums">
                      {formatPrice(
                        item.product.priceInSen *
                          item.quantity
                      )}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center gap-3">
                    <button
                      type="button"
                      aria-label={`Decrease ${item.product.name} quantity`}
                      onClick={() =>
                        handleQuantity(item.id, -1)
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-border"
                    >
                      <Minus className="h-4 w-4" />
                    </button>

                    <span className="tabular-nums">
                      {item.quantity}
                    </span>

                    <button
                      type="button"
                      aria-label={`Increase ${item.product.name} quantity`}
                      onClick={() =>
                        handleQuantity(item.id, 1)
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-border"
                    >
                      <Plus className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      aria-label={`Remove ${item.product.name}`}
                      onClick={() =>
                        setCart((previous) =>
                          previous.filter(
                            (entry) => entry.id !== item.id
                          )
                        )
                      }
                      className="ml-auto p-3 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex justify-between border-t border-border pt-5">
              <span className="font-medium">Subtotal</span>

              <span className="text-xl font-bold tabular-nums">
                {formatPrice(calculateTotal(cart))}
              </span>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
