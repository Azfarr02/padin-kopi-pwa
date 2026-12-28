"use client";

import Image from "next/image";
import { ArrowUpRight, Clock3, MapPin, ShoppingBag } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { useStoreAvailability } from "@/hooks/use-store-availability";
import { formatTodayHours } from "@/lib/store-availability";
import { homeCopy } from "@/lib/i18n";
import styles from "@/app/storefront.module.css";

export default function HomeIntro() {
  const { language } = useLanguage();
  const copy = homeCopy[language];
  const { availability, error } = useStoreAvailability();

  return (
    <div lang={language}>
      <section className="mt-4 grid overflow-hidden rounded-[1.75rem] border border-border bg-card sm:mt-7 lg:grid-cols-[1fr_0.95fr]">
        <div className="flex flex-col justify-center px-6 py-10 sm:px-10 sm:py-14 lg:px-12 lg:py-16">
          <p className="mb-5 flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />
            Nilai, Negeri Sembilan
          </p>

          <h2 className="max-w-xl font-serif text-[clamp(2.6rem,6vw,4.7rem)] font-semibold leading-[1.03] tracking-tight">
            {copy.heroStart}
            <span className="block italic text-[#925c36]">{copy.heroEnd}</span>
          </h2>

          <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
            {copy.heroDescription}
          </p>

          <a
            href="#menu"
            className="mt-7 inline-flex min-h-12 w-fit max-w-full items-center justify-center gap-3 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-colors duration-200 hover:bg-[#4f2e1d] motion-safe:active:scale-[0.97]"
          >
            {copy.exploreMenu}
            <ArrowUpRight aria-hidden="true" className="h-5 w-5 shrink-0" />
          </a>
        </div>

        <div className={`${styles.heroArt} relative isolate min-h-[250px] overflow-hidden sm:min-h-[340px] lg:min-h-[430px]`}>
          <div aria-hidden="true" className="absolute inset-x-[8%] bottom-[6%] h-[11%] rounded-[50%] bg-[#7c4b27]/20 blur-xl" />
          <div className={`${styles.heroImage} absolute inset-y-[8%] left-[5%] z-10 w-[61%]`}>
            <Image
              src="/products/kopi-ais-plastic.webp"
              alt="Pa’din Kopi Ais Ikat Tepi"
              fill
              loading="eager"
              sizes="(max-width: 639px) calc(61vw - 20px), (max-width: 1023px) calc(61vw - 40px), (max-width: 1279px) 29vw, 360px"
              fetchPriority="high"
              className="object-contain drop-shadow-[0_16px_14px_rgba(74,42,20,0.2)]"
            />
          </div>
          <div className={`${styles.heroImage} absolute inset-y-[14%] right-[3%] w-[49%]`}>
            <Image
              src="/products/kopi-ais-cup.webp"
              alt="Pa’din Kopi Ais Cup"
              fill
              loading="eager"
              sizes="(max-width: 639px) calc(49vw - 16px), (max-width: 1023px) calc(49vw - 32px), (max-width: 1279px) 24vw, 300px"
              className="object-contain drop-shadow-[0_16px_12px_rgba(74,42,20,0.16)]"
            />
          </div>
        </div>
      </section>

      <section className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-muted text-primary">
            <Clock3 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold">
              {language === "ms" ? "Waktu operasi hari ini" : "Today's operating hours"}
            </h3>
            <div aria-live="polite">
              <p className="mt-0.5 text-sm text-muted-foreground">
                {availability
                  ? formatTodayHours(availability.hours, language)
                  : error
                    ? language === "ms" ? "Waktu operasi tidak dapat disemak" : "Hours unavailable"
                    : language === "ms" ? "Menyemak waktu operasi..." : "Checking hours..."}
              </p>
              {availability && (
                <p className="text-sm text-muted-foreground">
                  {availability.hours.isOverride
                    ? language === "ms" ? "Waktu khas hari ini" : "Special hours today"
                    : copy.closedFriday}
                </p>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-muted text-primary">
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold">{copy.pickup}</h3>
            <p className="mt-0.5 text-sm text-muted-foreground">{copy.sameDay}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
