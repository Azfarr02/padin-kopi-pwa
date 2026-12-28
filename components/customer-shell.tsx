import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Language } from "@/lib/i18n";
import LanguageSwitcher from "@/components/language-switcher";
import styles from "@/app/storefront.module.css";

type CustomerShellProps = {
  children: ReactNode;
  language: Language;
  wide?: boolean;
  busy?: boolean;
};

export default function CustomerShell({
  children,
  language,
  wide = false,
  busy = false,
}: CustomerShellProps) {
  return (
    <div className={`${styles.storefront} min-h-svh bg-background text-foreground`} lang={language}>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <Link href="/" className="shrink-0 rounded-lg">
            <Image
              src="/brand/padin-logo.webp"
              alt="Pa’din Kopi Ais Nilai"
              width={576}
              height={384}
              loading="eager"
              unoptimized
              className="h-auto w-24 sm:w-32"
            />
          </Link>
          <LanguageSwitcher />
        </div>
      </header>
      <main
        aria-busy={busy}
        className={`mx-auto px-4 py-6 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-8 sm:pt-10 ${wide ? "max-w-6xl" : "max-w-xl"}`}
      >
        {children}
      </main>
    </div>
  );
}
