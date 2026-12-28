"use client";

import Image from "next/image";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Plus } from "lucide-react";
import type { Product, ProductGroup, Packaging, Variation } from "@/lib/menu";
import type { DrinkPreferences } from "@/lib/cart";
import { formatPrice } from "@/lib/menu";
import { useLanguage } from "@/hooks/use-language";
import { menuCopy } from "@/lib/menu-i18n";

const variations = [
  "normal",
  "chocolate-drizzle",
  "caramel-drizzle",
  "cheese-bakar",
] as const;

const packagingOptions = ["plastic", "cup"] as const;

const labels = {
  en: {
    variation: "Drink variation",
    packaging: "Packaging",
    normal: "Normal",
    "chocolate-drizzle": "Chocolate Drizzle",
    "caramel-drizzle": "Caramel Drizzle",
    "cheese-bakar": "Cheese Bakar",
    plastic: "Ikat Tepi",
    cup: "Cup",
    cupOnly: "Cheese Bakar is available in a cup only.",
    unavailable: "Not available",
    normalPhoto: "Normal drink shown",
    photoPending: "Photo coming soon",
  },
  ms: {
    variation: "Pilihan minuman",
    packaging: "Bekas",
    normal: "Biasa",
    "chocolate-drizzle": "Chocolate Drizzle",
    "caramel-drizzle": "Caramel Drizzle",
    "cheese-bakar": "Cheese Bakar",
    plastic: "Ikat Tepi",
    cup: "Cawan",
    cupOnly: "Cheese Bakar hanya tersedia dalam cawan.",
    unavailable: "Tidak tersedia",
    normalPhoto: "Gambar minuman biasa",
    photoPending: "Gambar akan datang",
  },
} as const;

interface ProductCardProps {
  group: ProductGroup;
  onAdd: (product: Product, preferences: DrinkPreferences) => void;
}

function optionStyle(active: boolean) {
  return "min-h-11 rounded-xl border px-2.5 py-2 text-sm font-medium leading-snug transition-colors duration-200 motion-safe:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 " +
    (active ? "border-primary bg-primary/10 font-semibold text-foreground" : "border-border bg-card hover:bg-muted");
}

export default function ProductCard({ group, onAdd }: ProductCardProps) {
  const { language } = useLanguage();
  const copy = menuCopy[language];
  const label = labels[language];
  const first = group.products[0];
  const [variation, setVariation] = useState<Variation>(first?.variation ?? "normal");
  const [packaging, setPackaging] = useState<Packaging>(first?.packaging ?? "plastic");
  const [lessIce, setLessIce] = useState(false);
  const [lessSweet, setLessSweet] = useState(false);
  const reduceMotion = useReducedMotion();

  const hasVariants = Boolean(first?.drinkKey);
  const selected = hasVariants
    ? group.products.find((item) =>
        item.variation === variation && item.packaging === packaging)
    : first;
  const referencePhoto = hasVariants && selected
    ? group.products.find((item) =>
        item.variation === "normal" && item.packaging === selected.packaging)
    : undefined;
  const imagePath = selected?.imagePath ?? referencePhoto?.imagePath;
  const showingReference = !selected?.imagePath && Boolean(referencePhoto?.imagePath);

  const description =
    language === "ms"
      ? selected?.descriptionMs || selected?.description
      : selected?.description;

  function chooseVariation(next: Variation) {
    setVariation(next);
    if (next === "cheese-bakar") {
      setPackaging("cup");
    } else if (!group.products.some((item) =>
      item.variation === next && item.packaging === packaging)) {
      const match = group.products.find((item) => item.variation === next);
      if (match?.packaging) setPackaging(match.packaging);
    }
  }

  return (
    <article lang={language} className="flex h-full min-w-0 flex-col rounded-3xl border border-border bg-card p-4 shadow-[0_4px_18px_rgba(86,51,25,0.05)] sm:p-5">
      <figure className="mb-5">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_30%,#faf0e1_0%,#e8d3b9_100%)]">
          {imagePath ? (
            <motion.div
              key={imagePath}
              initial={reduceMotion ? false : { opacity: 0.75 }}
              animate={{ opacity: 1 }}
              transition={{ duration: reduceMotion ? 0 : 0.18, ease: "easeOut" }}
              className="absolute inset-0"
            >
              <Image
                src={imagePath}
                alt={showingReference ? referencePhoto?.name ?? group.name : selected?.name ?? group.name}
                fill
                sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 30vw"
                className="object-contain p-3 drop-shadow-[0_10px_8px_rgba(86,51,25,0.12)]"
                loading="lazy"
                unoptimized
              />
            </motion.div>
          ) : (
            <div className="flex h-full items-center justify-center p-4 text-center text-sm text-[#67503d]">
              {label.photoPending}
            </div>
          )}
          {showingReference && (
            <p className="absolute inset-x-3 bottom-3 rounded-md bg-[#fffaf3]/95 px-3 py-2 text-center text-xs font-medium text-[#594333]">
              {label.normalPhoto}
            </p>
          )}
        </div>
      </figure>

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-serif text-2xl font-semibold tracking-tight">{group.name}</h3>
          {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
        </div>
        <p aria-live="polite" className="shrink-0 whitespace-nowrap text-lg font-bold tabular-nums text-primary">
          {selected ? formatPrice(selected.priceInSen) : "—"}
        </p>
      </div>

      {hasVariants && (
        <div className="mt-5 space-y-4 border-t border-border pt-4">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">{label.variation}</legend>
            <div className="grid grid-cols-2 gap-2">
              {variations.map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={variation === value}
                  disabled={!group.products.some((item) => item.variation === value)}
                  onClick={() => chooseVariation(value)}
                  className={optionStyle(variation === value)}
                >
                  {label[value]}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold">{label.packaging}</legend>
            <div className="grid grid-cols-2 gap-2">
              {packagingOptions.map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={packaging === value}
                  disabled={!group.products.some((item) =>
                    item.variation === variation && item.packaging === value)}
                  onClick={() => setPackaging(value)}
                  className={optionStyle(packaging === value)}
                >
                  {label[value]}
                </button>
              ))}
            </div>
            {variation === "cheese-bakar" && (
              <p className="mt-2 text-sm text-muted-foreground">{label.cupOnly}</p>
            )}
          </fieldset>
        </div>
      )}

      <div className="mt-4 grid gap-1 border-t border-border pt-3 text-sm sm:grid-cols-2">
        <label className="flex min-h-11 cursor-pointer items-center gap-2">
          <input type="checkbox" checked={lessIce}
            onChange={(event) => setLessIce(event.target.checked)}
            className="h-5 w-5 accent-primary" />
          {copy.lessIce}
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-2">
          <input type="checkbox" checked={lessSweet}
            onChange={(event) => setLessSweet(event.target.checked)}
            className="h-5 w-5 accent-primary" />
          {copy.lessSweet}
        </label>
      </div>

      <div className="flex-1" aria-hidden="true" />
      <motion.button
        type="button"
        disabled={!selected?.available}
        whileTap={selected?.available && !reduceMotion ? { scale: 0.97 } : undefined}
        onClick={() => {
          if (selected?.available) onAdd(selected, { lessIce, lessSweet });
        }}
        className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-colors duration-200 hover:bg-[#4f2e1d] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {selected?.available && <Plus className="h-4 w-4" />}
        {!selected ? label.unavailable : selected.available ? copy.addToCart : copy.soldOut}
      </motion.button>
    </article>
  );
}
