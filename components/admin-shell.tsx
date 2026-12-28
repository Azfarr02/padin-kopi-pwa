import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChartColumn,
  Coffee,
  LayoutDashboard,
  LogOut,
  ShoppingBag,
} from "lucide-react";
import { logout } from "@/app/login/actions";
import styles from "@/app/storefront.module.css";

const links = [
  {
    key: "dashboard",
    name: "Home",
    href: "/admin",
    Icon: LayoutDashboard,
  },
  {
    key: "orders",
    name: "Orders",
    href: "/admin/orders",
    Icon: ShoppingBag,
  },
  {
    key: "products",
    name: "Products",
    href: "/admin/products",
    Icon: Coffee,
  },
  {
    key: "analytics",
    name: "Analytics",
    href: "/admin/analytics",
    Icon: ChartColumn,
  },
] as const;

type Props = {
  active: (typeof links)[number]["key"];
  children: ReactNode;
};

export default function AdminShell({
  active,
  children,
}: Props) {
  return (
    <div
      className={`${styles.storefront} min-h-svh bg-background text-foreground`}
    >
      <header className="border-b border-border bg-card">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="flex items-center justify-between gap-3 py-3">
            <Link
              href="/admin"
              prefetch={false}
              className="flex min-w-0 items-center gap-3 rounded-lg"
            >
              <Image
                src="/brand/padin-logo.webp"
                alt="Pa’din Kopi Ais Nilai"
                width={576}
                height={384}
                loading="eager"
                unoptimized
                className="h-auto w-24 shrink-0 sm:w-28"
              />

              <span className="text-sm font-semibold sm:text-base">
                Owner dashboard
              </span>
            </Link>

            <form action={logout}>
              <button
                type="submit"
                aria-label="Sign out"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border text-primary transition-colors hover:bg-muted"
              >
                <LogOut
                  className="h-5 w-5"
                  aria-hidden="true"
                />
              </button>
            </form>
          </div>

          <nav
            aria-label="Owner navigation"
            className="grid grid-cols-4 gap-1 pb-3 sm:max-w-xl sm:gap-2"
          >
            {links.map(({ key, name, href, Icon }) => (
              <Link
                key={key}
                href={href}
                prefetch={false}
                aria-current={
                  active === key ? "page" : undefined
                }
                className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs font-semibold transition-colors sm:flex-row sm:gap-2 sm:px-3 sm:text-sm ${
                  active === key
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                <Icon
                  className="h-5 w-5 shrink-0"
                  aria-hidden="true"
                />

                {name}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-8 sm:pt-9">
        {children}
      </main>
    </div>
  );
}