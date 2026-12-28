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
import { formatPrice, groupProducts } from "@/lib/menu";
import { useLanguage } from "@/hooks/use-language";
import { menuCopy } from "@/lib/menu-i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { useCart } from "@/hooks/use-cart";
import ProductCard from "./product-card";

export default function MenuSection() {
  const { language } = useLanguage();
  const copy = menuCopy[language];
  const {
    products,
    loading,
    error,
    reload,
    cart,
    add,
    changeQuantity,
    remove,
    clear,
    itemCount,
    total,
    hasUnavailableItems,
  } = useCart();

  const reduceMotion = useReducedMotion();

  return (
    <section
      id="menu"
      lang={language}
      className="scroll-mt-6 pt-10 pb-36 sm:pt-14 lg:pb-14"
    >
      <h2 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
        {copy.title}
      </h2>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)] lg:gap-7">
        <div className="min-w-0" aria-busy={loading}>
          {loading ? (
            <div
              role="status"
              aria-label={copy.loading}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:gap-5"
            >
              {[1, 2, 3, 4].map((index) => (
                <div
                  key={index}
                  className="space-y-4 rounded-3xl border border-border bg-card p-4"
                >
                  <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
                  <Skeleton className="h-7 w-2/3" />
                  <Skeleton className="h-4 w-1/3" />
                  <div className="grid grid-cols-2 gap-2">
                    {[1, 2, 3, 4].map((option) => (
                      <Skeleton key={option} className="h-11 rounded-xl" />
                    ))}
                  </div>
                  <Skeleton className="h-11 w-full rounded-xl" />
                  <Skeleton className="h-11 w-full rounded-xl" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div
              role="alert"
              className="mt-6 rounded-xl border border-border bg-card p-6 text-center"
            >
              <p className="text-sm text-muted-foreground">
                {copy.error}
              </p>

              <button
                type="button"
                onClick={reload}
                className="mt-4 rounded-lg bg-primary px-5 py-3 text-sm font-medium text-primary-foreground"
              >
                {copy.retry}
              </button>
            </div>
          ) : products.length === 0 ? (
            <p className="mt-6 text-sm text-muted-foreground">
              {copy.unavailable}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:gap-5">
              {groupProducts(products).map((group) => (
                <ProductCard
                  key={group.id}
                  group={group}
                  onAdd={add}
                />
              ))}
            </div>
          )}

        </div>
        <aside
          id="cart"
          aria-label={copy.cartTitle}
          className="min-w-0 scroll-mt-6 rounded-3xl border border-border bg-card p-5 shadow-[0_8px_30px_rgba(86,51,25,0.05)] lg:sticky lg:top-6 lg:max-h-[calc(100svh-3rem)] lg:overflow-y-auto"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold">
              <ShoppingBag className="h-5 w-5" />
              {copy.cartTitle}
            </h2>

            {!loading && !error && (
              <span
                aria-live="polite"
                className="whitespace-nowrap text-sm text-muted-foreground"
              >
                {copy.itemCount(itemCount)}
              </span>
            )}
          </div>

          {loading ? (
            <div className="mt-5 space-y-3">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-10 w-24" />
            </div>
          ) : error ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {copy.cartUnavailable}
            </p>
          ) : cart.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl bg-muted/60 px-4 py-9 text-center">
              <ShoppingBag aria-hidden="true" className="mb-3 h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium text-muted-foreground">{copy.empty}</p>
            </div>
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
                      exit={{
                        opacity: 0,
                        transition: {
                          duration: reduceMotion ? 0 : 0.16,
                        },
                      }}
                      transition={{
                        duration: reduceMotion ? 0 : 0.2,
                      }}
                      className="py-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="break-words font-medium">
                            {item.product.name}
                          </h3>
                          {!item.product.available && (
                            <span className="mt-1 inline-block rounded-full bg-red-100 px-2 py-1 text-xs font-medium text-red-800">
                              {copy.soldOut}
                            </span>
                          )}
                          <p className="mt-1 text-xs text-muted-foreground">
                            {item.preferences.lessIce
                              ? copy.lessIce
                              : copy.normalIce}

                            {" · "}

                            {item.preferences.lessSweet
                              ? copy.lessSweet
                              : copy.normalSweet}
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
                          aria-label={copy.decrease(item.product.name)}
                          onClick={() =>
                            changeQuantity(item.id, -1)
                          }
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border transition-colors hover:bg-muted motion-safe:active:scale-[0.97]"
                        >
                          <Minus className="h-4 w-4" />
                        </button>

                        <span className="tabular-nums">
                          {item.quantity}
                        </span>

                        <button
                          type="button"
                          aria-label={copy.increase(item.product.name)}
                          disabled={!item.product.available}
                          onClick={() =>
                            changeQuantity(item.id, 1)
                          }
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border transition-colors enabled:hover:bg-muted motion-safe:enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          aria-label={copy.remove(item.product.name)}
                          onClick={() => remove(item.id)}
                          className="ml-auto flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border pt-5">
                <span className="font-medium">
                  {copy.subtotal}
                </span>

                <span className="text-xl font-bold tabular-nums">
                  {formatPrice(total)}
                </span>
              </div>

              <button
                type="button"
                onClick={clear}
                className="mt-5 text-sm text-muted-foreground underline underline-offset-4 hover:text-destructive"
              >
                {copy.clear}
              </button>

              {hasUnavailableItems ? (
                <div className="mt-5 space-y-3">
                  <p
                    role="alert"
                    className="rounded-lg bg-red-50 p-3 text-sm text-red-800"
                  >
                    {copy.removeUnavailable}
                  </p>

                  <button
                    type="button"
                    disabled
                    className="min-h-12 w-full cursor-not-allowed rounded-xl bg-primary px-5 py-3 font-medium text-primary-foreground opacity-50"
                  >
                    {copy.checkout}
                  </button>
                </div>
              ) : (
                <Link
                  href="/checkout"
                  className="mt-5 flex min-h-12 w-full items-center justify-center text-center rounded-xl bg-primary px-5 py-3 font-medium text-primary-foreground transition-colors hover:bg-primary/90 motion-safe:active:scale-[0.97]"
                >
                  {copy.checkout}
                </Link>
              )}
            </>
          )}
        </aside>
      </div>

      <AnimatePresence>
        {!loading && !error && itemCount > 0 && (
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
              transition: {
                duration: reduceMotion ? 0 : 0.16,
              },
            }}
            transition={{
              duration: reduceMotion ? 0 : 0.2,
            }}
            className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden"
          >
            <a
              href="#cart"
              className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-primary px-5 py-3 text-primary-foreground shadow-lg"
            >
              <div className="flex min-w-0 items-center gap-3">
                <ShoppingBag className="h-5 w-5" />

                <div>
                  <p className="text-sm font-semibold">
                    {copy.viewCart}
                  </p>

                  <p className="text-xs opacity-80">
                    {copy.itemCount(itemCount)}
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
