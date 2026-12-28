import Image from "next/image";
import StoreStatus from "@/components/store-status";
import MenuSection from "@/components/menu-section";
import HomeIntro from "@/components/home-intro";
import LanguageSwitcher from "@/components/language-switcher";
import styles from "./storefront.module.css";

export default function Home() {
  return (
    <div className={`${styles.storefront} min-h-svh bg-background text-foreground`}>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-8">
          <h1 className="shrink-0">
            <Image
              src="/brand/padin-logo.webp"
              alt="Pa’din Kopi Ais Nilai"
              width={576}
              height={384}
              loading="eager"
              unoptimized
              className="h-auto w-24 sm:w-32"
            />
          </h1>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <StoreStatus />
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-8">
        <HomeIntro />
        <MenuSection />
      </main>

      <footer className="border-t border-border bg-card px-5 py-7 text-center text-sm text-muted-foreground">
        Pa&apos;din Kopi Ais Nilai
      </footer>
    </div>
  );
}
