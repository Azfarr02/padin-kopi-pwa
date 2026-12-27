"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Plus } from "lucide-react";
import type { Product } from "@/lib/menu";
import type { DrinkPreferences } from "@/lib/cart";
import { formatPrice } from "@/lib/menu";
import { useLanguage } from "@/hooks/use-language";
import { menuCopy } from "@/lib/menu-i18n";

interface ProductCardProps {
  product: Product;
  onAdd: (
    product: Product,
    preferences: DrinkPreferences
  ) => void;
}

export default function ProductCard({
  product,
  onAdd,
}: ProductCardProps) {
  const { language } = useLanguage();
  const copy = menuCopy[language];
  const malayDescription = product.descriptionMs?.trim();
  const description = language === "ms" ? malayDescription || product.description : product.description;
  const descriptionLanguage = language === "ms" && malayDescription ? "ms" : "en";

  const [lessIce, setLessIce] = useState(false);
  const [lessSweet, setLessSweet] = useState(false);
  const reduceMotion = useReducedMotion();

  return (
    <article lang={language} className="flex flex-col rounded-xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-serif text-xl font-semibold">
            {product.name}
          </h3>

          {description && (
            <p lang={descriptionLanguage} className="mt-2 text-sm text-muted-foreground">
              {description}
            </p>
          )}
        </div>

        <p className="whitespace-nowrap font-semibold tabular-nums">
          {formatPrice(product.priceInSen)}
        </p>
      </div>

      {product.available ? (
        <>
          <div className="mt-5 space-y-3 text-sm">
            <label className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={lessIce}
                onChange={(event) =>
                  setLessIce(event.target.checked)
                }
                className="h-5 w-5 accent-primary"
              />
              {copy.lessIce}
            </label>

            <label className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={lessSweet}
                onChange={(event) =>
                  setLessSweet(event.target.checked)
                }
                className="h-5 w-5 accent-primary"
              />
              {copy.lessSweet}
            </label>
          </div>

          <motion.button
            type="button"
            whileTap={
              reduceMotion ? undefined : { scale: 0.97 }
            }
            onClick={() =>
              onAdd(product, { lessIce, lessSweet })
            }
            className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 text-center rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            {copy.addToCart}
          </motion.button>
        </>
      ) : (
        <div className="mt-5 rounded-lg bg-muted px-4 py-3 text-center text-sm text-muted-foreground">
          {copy.soldOut}
        </div>
      )}
    </article>
  );
}
