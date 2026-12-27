"use client";

import { useEffect } from "react";
import { useLanguage } from "@/hooks/use-language";

export default function LanguageSwitcher() {
  const { language, setLanguage } = useLanguage();

  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = language;
    return () => {
      document.documentElement.lang = previous;
    };
  }, [language]);

  return (
    <div
      role="group"
      aria-label="Language / Bahasa"
      className="inline-flex shrink-0 items-center rounded-lg border border-border bg-card p-1"
    >
      {([
        ["en", "EN", "English"],
        ["ms", "BM", "Bahasa Melayu"],
      ] as const).map(([value, label, name]) => (
        <button
          key={value}
          type="button"
          lang={value}
          aria-label={name}
          aria-pressed={language === value}
          onClick={() => setLanguage(value)}
          className={
            "min-h-10 min-w-10 rounded-md px-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring " +
            (language === value
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted")
          }
        >
          {label}
        </button>
      ))}
    </div>
  );
}
