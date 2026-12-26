
import { Clock3, MapPin, ShoppingBag } from "lucide-react";
import StoreStatus from "@/components/store-status";

export default function Home() {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
          <div>
            <h1 className="font-serif text-2xl font-bold">
              Pa&apos;din
            </h1>

            <p className="text-xs text-muted-foreground">
              Kopi Ais Nilai
            </p>
          </div>

          <StoreStatus />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5">
        <section className="py-14 sm:py-24">
          <div className="max-w-2xl">
            <div className="mb-5 flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4" />
              Nilai, Negeri Sembilan
            </div>

            <h2 className="font-serif text-5xl font-semibold leading-tight sm:text-7xl">
              Good days start
              <span className="block italic text-[#8b6043]">
                with kopi.
              </span>
            </h2>

            <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground">
              Order your favourite kopi ais and collect it
              at your preferred pickup time.
            </p>

            <a
              href="#menu"
              className="mt-8 inline-flex min-h-12 items-center gap-2 whitespace-nowrap rounded-xl bg-primary px-6 py-3 font-medium text-primary-foreground transition-colors hover:bg-primary/90 active:scale-[0.97]"
            >
              <ShoppingBag className="h-5 w-5" />
              Explore menu
            </a>
          </div>
        </section>

        <section className="grid gap-4 border-y border-border py-6 sm:grid-cols-2">
          <div className="flex items-center gap-4">
            <Clock3 className="h-6 w-6 shrink-0" />

            <div>
              <h3 className="font-medium">Operating hours</h3>

              <p className="text-sm text-muted-foreground">
                11:30 AM – 5:30 PM
              </p>

              <p className="text-sm text-muted-foreground">
                Closed every Friday
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <ShoppingBag className="h-6 w-6 shrink-0" />

            <div>
              <h3 className="font-medium">Self-pickup</h3>

              <p className="text-sm text-muted-foreground">
                Same-day orders only
              </p>
            </div>
          </div>
        </section>

        <section id="menu" className="scroll-mt-6 py-12">
          <h2 className="font-serif text-3xl font-semibold">
            Our menu
          </h2>

          <div className="mt-6 rounded-xl border border-border bg-card p-8 text-center">
            <p className="text-muted-foreground">
              Menu coming soon.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-border px-5 py-6 text-center text-sm text-muted-foreground">
        Pa&apos;din Kopi Ais Nilai
      </footer>
    </div>
  );
}
