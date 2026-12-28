import type { Language } from "@/lib/i18n";

export type StoreHours = {
  isClosed: boolean;
  openingMinute: number | null;
  closingMinute: number | null;
  isOverride: boolean;
};

export type StoreAvailability = {
  status: "open" | "closed" | "paused";
  date: string;
  slots: { value: string; label: string }[];
  hours: StoreHours;
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMinute(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 1439;
}

export function parseStoreAvailability(value: unknown): StoreAvailability | null {
  if (!record(value)) return null;

  const { status, date, slots, hours } = value;
  if (
    (status !== "open" && status !== "closed" && status !== "paused") ||
    typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Array.isArray(slots) || !record(hours) ||
    typeof hours.isClosed !== "boolean" || typeof hours.isOverride !== "boolean"
  ) return null;

  const opening = hours.openingMinute;
  const closing = hours.closingMinute;

  if (hours.isClosed) {
    if (opening !== null || closing !== null || status !== "closed") return null;
  } else {
    if (!isMinute(opening) || !isMinute(closing) || opening >= closing) return null;
  }

  if (slots.length > 96 || (status !== "open" && slots.length !== 0)) return null;

  const verifiedSlots: StoreAvailability["slots"] = [];
  let previous = -1;

  for (const slot of slots) {
    if (
      !record(slot) ||
      typeof slot.value !== "string" ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.value) ||
      typeof slot.label !== "string" || slot.label.length > 24
    ) return null;

    const [hour, minute] = slot.value.split(":").map(Number);
    const minutes = hour * 60 + minute;
    if (
      !isMinute(opening) || !isMinute(closing) ||
      minutes < opening || minutes > closing ||
      minutes % 15 !== 0 || minutes <= previous
    ) return null;

    verifiedSlots.push({ value: slot.value, label: slot.label });
    previous = minutes;
  }

  return {
    status, date, slots: verifiedSlots,
    hours: {
      isClosed: hours.isClosed,
      isOverride: hours.isOverride,
      openingMinute: isMinute(opening) ? opening : null,
      closingMinute: isMinute(closing) ? closing : null,
    },
  };
}

function displayTime(minutes: number, language: Language): string {
  const hour = Math.floor(minutes / 60);
  const minute = String(minutes % 60).padStart(2, "0");
  const period = language === "ms"
    ? hour < 12 ? "pagi" : hour === 12 ? "tengah hari" : hour < 19 ? "petang" : "malam"
    : hour < 12 ? "AM" : "PM";
  return `${hour % 12 || 12}:${minute} ${period}`;
}

export function formatTodayHours(hours: StoreHours, language: Language): string {
  if (hours.isClosed || hours.openingMinute === null || hours.closingMinute === null) {
    return language === "ms" ? "Tutup hari ini" : "Closed today";
  }

  return `${displayTime(hours.openingMinute, language)} – ${displayTime(hours.closingMinute, language)}`;
}
