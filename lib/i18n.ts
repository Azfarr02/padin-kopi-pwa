export type Language = "en" | "ms";

export const homeCopy = {
  en: {
    heroStart: "Good days start",
    heroEnd: "with kopi.",
    heroDescription:
      "Order your favourite kopi ais and collect it at your preferred pickup time.",
    exploreMenu: "Explore menu",
    operatingHours: "Operating hours",
    time: "11:30 AM – 5:30 PM",
    closedFriday: "Closed every Friday",
    pickup: "Self-pickup",
    sameDay: "Same-day orders only",
  },
  ms: {
    heroStart: "Hari yang indah bermula",
    heroEnd: "dengan kopi.",
    heroDescription:
      "Pesan kopi ais kegemaran anda dan ambil di gerai pada waktu pilihan anda.",
    exploreMenu: "Lihat menu",
    operatingHours: "Waktu operasi",
    time: "11:30 pagi – 5:30 petang",
    closedFriday: "Tutup setiap Jumaat",
    pickup: "Ambil sendiri",
    sameDay: "Pesanan untuk hari yang sama sahaja",
  },
} as const;

export function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "ms";
}
