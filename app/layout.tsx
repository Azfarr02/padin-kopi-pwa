
import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Fraunces } from "next/font/google";
import "./globals.css";
import PwaRegister from "@/components/pwa-register";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Pa'din Kopi Ais Nilai",
    template: "%s | Pa'din Kopi Ais Nilai",
  },
  description:
    "Order your favourite kopi ais from Pa'din Kopi Ais Nilai and collect it at your preferred pickup time.",
  applicationName: "Pa'din Kopi Ais",
  openGraph: {
    title: "Pa'din Kopi Ais Nilai",
    description:
      "Order your favourite coffee online and pick it up at our stall.",
    type: "website",
    locale: "en_MY",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${fraunces.variable}`}
    >
      <body className="antialiased">{children}
<PwaRegister /></body>
    </html>
  );
}
