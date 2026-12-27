"use client";

import { Clock3, MapPin, ShoppingBag } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { homeCopy } from "@/lib/i18n";

export default function HomeIntro() {
  const { language } = useLanguage();
  const copy = homeCopy[language];

  return (
    <div lang={language}>
      <section className="py-14 sm:py-24">
        <div className="max-w-2xl">
          <div className="mb-5 flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4" />
            Nilai, Negeri Sembilan
          </div>

          <h2 className="font-serif text-4xl font-semibold leading-tight sm:text-7xl">
            {copy.heroStart}
            <span className="block italic text-[#8b6043]">
              {copy.heroEnd}
            </span>
          </h2>

          <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground">
            {copy.heroDescription}
          </p>

          <a
            href="#menu"
            className="mt-8 inline-flex min-h-12 items-center gap-2 whitespace-nowrap rounded-xl bg-primary px-6 py-3 font-medium text-primary-foreground transition-colors hover:bg-primary/90 motion-safe:active:scale-[0.97]"
          >
            <ShoppingBag className="h-5 w-5" />
            {copy.exploreMenu}
          </a>
        </div>
      </section>

      <section className="grid gap-4 border-y border-border py-6 sm:grid-cols-2">
        <div className="flex items-center gap-4">
          <Clock3 className="h-6 w-6 shrink-0" />
          <div>
            <h3 className="font-medium">{copy.operatingHours}</h3>
            <p className="text-sm text-muted-foreground">{copy.time}</p>
            <p className="text-sm text-muted-foreground">{copy.closedFriday}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <ShoppingBag className="h-6 w-6 shrink-0" />
          <div>
            <h3 className="font-medium">{copy.pickup}</h3>
            <p className="text-sm text-muted-foreground">{copy.sameDay}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
