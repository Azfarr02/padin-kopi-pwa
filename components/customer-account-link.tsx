"use client";

import Link from "next/link";
import { UserRound } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { accountText } from "@/lib/account-copy";

export default function CustomerAccountLink() {
  const { language } = useLanguage();
  return (
    <Link href="/account" prefetch={false}
      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 text-sm font-semibold text-primary transition-colors hover:bg-muted">
      <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />
      {accountText(language, "Account")}
    </Link>
  );
}
