
"use client";

import Link from "next/link";
import {
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  ArrowUpRight,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from "motion/react";
import { products, formatPrice } from "@/lib/menu";
import { useCart } from "@/hooks/use-cart";
import ProductCard from "./product-card";

export default function MenuSection() {
  const {
    cart,
    add,
    changeQuantity,
    remove,
    clear,
    itemCount,
    total,
  } = useCart();

  const reduceMotion = useReducedMotion();

  return (
    <section id="menu" className="scroll-mt-6 py-12 pb-32 sm:pb-12">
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
            onAdd={add}
          />
        ))}
      </div>

      <div
        id="cart"
        className="mt-8 scroll-mt-6 rounded-xl border border-border bg-card p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold">
            <ShoppingBag className="h-5 w-5" />
            Your cart
          </h2>

          <span
            aria-live="polite"
            className="whitespace-nowrap text-sm text-muted-foreground"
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
              <AnimatePresence initial={false}>
                {cart.map((item) => (
                  <motion.div
                    key={item.id}
                    layout={!reduceMotion}
                    initial={
                      reduceMotion
                        ? false
                        : { opacity: 0, y: 8 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{
                      duration: reduceMotion ? 0 : 0.2,
                    }}
                    className="py-4"
                  >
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

                      <p className="whitespace-nowrap font-medium tabular-nums">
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
                          changeQuantity(item.id, -1)
                        }
                        className="flex h-11 w-11 items-center justify-center rounded-lg border border-border"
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
                          changeQuantity(item.id, 1)
                        }
                        className="flex h-11 w-11 items-center justify-center rounded-lg border border-border"
                      >
                        <Plus className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        aria-label={`Remove ${item.product.name}`}
                        onClick={() => remove(item.id)}
                        className="ml-auto flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-border pt-5">
              <span className="font-medium">Subtotal</span>

              <span className="text-xl font-bold tabular-nums">
                {formatPrice(total)}
              </span>
            </div>

            <button
              type="button"
              onClick={clear}
              className="mt-5 text-sm text-muted-foreground underline underline-offset-4 hover:text-destructive"
            >
              Empty cart
            </button>

            <Link
              href="/checkout"
              className="mt-5 flex min-h-12 w-full items-center justify-center whitespace-nowrap rounded-xl bg-primary px-5 py-3 font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Proceed to checkout
            </Link>

          </>
        )}
      </div>

      <AnimatePresence>
        {itemCount > 0 && (
          <motion.div
            initial={
              reduceMotion
                ? false
                : { opacity: 0, y: 20 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={{
              opacity: 0,
              y: reduceMotion ? 0 : 20,
            }}
            transition={{
              duration: reduceMotion ? 0 : 0.2,
            }}
            className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:hidden"
          >
            <a
              href="#cart"
              className="flex min-h-14 items-center justify-between gap-3 rounded-xl bg-primary px-5 py-3 text-primary-foreground"
            >
              <div className="flex items-center gap-3">
                <ShoppingBag className="h-5 w-5" />

                <div>
                  <p className="text-sm font-semibold">
                    View cart
                  </p>
                  <p className="text-xs opacity-80">
                    {itemCount} items
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-semibold tabular-nums">
                  {formatPrice(total)}
                </span>
                <ArrowUpRight className="h-4 w-4" />
              </div>
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
