import StoreStatus from "@/components/store-status";
import MenuSection from "@/components/menu-section";
import HomeIntro from "@/components/home-intro";
import LanguageSwitcher from "@/components/language-switcher";

export default function Home() {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-5">
          <div>
            <h1 className="font-serif text-2xl font-bold">
              Pa&apos;din
            </h1>
            <p className="text-xs text-muted-foreground">Kopi Ais Nilai</p>
          </div>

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
