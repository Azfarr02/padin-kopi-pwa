import Image from "next/image";
import StoreStatus from "@/components/store-status";
import MenuSection from "@/components/menu-section";
import HomeIntro from "@/components/home-intro";
import LanguageSwitcher from "@/components/language-switcher";

export default function Home() {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-5">
          <h1 className="shrink-0">
            <Image
              src="/brand/padin-logo.webp"
              alt="Pa’din Kopi Ais Nilai"
              width={576}
              height={384}
              loading="eager"
              unoptimized
              className="h-auto w-28 sm:w-36"
            />
          </h1>

          <div className="flex flex-wrap items-center gap-2">
            <LanguageSwitcher />
            <StoreStatus />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5">
        <HomeIntro />
        <MenuSection />
      </main>

      <footer className="border-t border-border px-5 py-6 text-center text-sm text-muted-foreground">
        Pa&apos;din Kopi Ais Nilai
      </footer>
    </div>
  );
}
