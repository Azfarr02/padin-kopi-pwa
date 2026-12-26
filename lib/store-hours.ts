
export const STORE_TIMEZONE = "Asia/Kuala_Lumpur";

export const STORE_HOURS = {
  opening: 11 * 60 + 30,
  closing: 17 * 60 + 30,
  closedDays: ["Friday"],
  pickupInterval: 15,
};

export function getMalaysiaDateTime(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: STORE_TIMEZONE,
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  function getPart(type: Intl.DateTimeFormatPartTypes) {
    return parts.find((part) => part.type === type)?.value ?? "";
  }

  return {
    weekday: getPart("weekday"),
    date: `${getPart("year")}-${getPart("month")}-${getPart("day")}`,
    minutes:
      Number(getPart("hour")) * 60 +
      Number(getPart("minute")),
  };
}

export function isStoreOpen(now = new Date()): boolean {
  const { weekday, minutes } = getMalaysiaDateTime(now);

  return (
    !STORE_HOURS.closedDays.includes(weekday) &&
    minutes >= STORE_HOURS.opening &&
    minutes < STORE_HOURS.closing
  );
}

export function formatTime(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;

  return `${displayHour}:${String(minute).padStart(2, "0")} ${period}`;
}

export function getAvailablePickupSlots(now = new Date()) {
  if (!isStoreOpen(now)) return [];

  const { minutes } = getMalaysiaDateTime(now);
  const slots: { value: string; label: string }[] = [];

  for (
    let time = STORE_HOURS.opening;
    time <= STORE_HOURS.closing;
    time += STORE_HOURS.pickupInterval
  ) {
    if (time <= minutes) continue;

    const hour = String(Math.floor(time / 60)).padStart(2, "0");
    const minute = String(time % 60).padStart(2, "0");

    slots.push({
      value: `${hour}:${minute}`,
      label: formatTime(time),
    });
  }

  return slots;
}

export function isValidPickupTime(
  date: string,
  time: string,
  now = new Date()
): boolean {
  const currentDate = getMalaysiaDateTime(now).date;

  if (date !== currentDate) return false;

  return getAvailablePickupSlots(now).some(
    (slot) => slot.value === time
  );
}
