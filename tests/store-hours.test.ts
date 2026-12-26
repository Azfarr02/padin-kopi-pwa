
import { describe, expect, it } from "vitest";
import {
  isStoreOpen,
  getAvailablePickupSlots,
  isValidPickupTime,
} from "../lib/store-hours";

describe("Store operating hours", () => {
  it("is closed on Friday", () => {
    const date = new Date("2026-12-25T04:00:00Z");

    expect(isStoreOpen(date)).toBe(false);
  });

  it("is closed before 11:30 AM", () => {
    const date = new Date("2026-12-26T03:29:00Z");

    expect(isStoreOpen(date)).toBe(false);
  });

  it("opens at 11:30 AM", () => {
    const date = new Date("2026-12-26T03:30:00Z");

    expect(isStoreOpen(date)).toBe(true);
  });

  it("is open at 5:29 PM", () => {
    const date = new Date("2026-12-26T09:29:00Z");

    expect(isStoreOpen(date)).toBe(true);
  });

  it("closes at 5:30 PM", () => {
    const date = new Date("2026-12-26T09:30:00Z");

    expect(isStoreOpen(date)).toBe(false);
  });

  it("is open on Sunday during business hours", () => {
    const date = new Date("2026-12-27T04:00:00Z");

    expect(isStoreOpen(date)).toBe(true);
  });
});

describe("Pickup scheduling", () => {
  const now = new Date("2026-12-26T04:00:00Z");

  it("generates available 15-minute pickup slots", () => {
    const slots = getAvailablePickupSlots(now);

    expect(slots[0].value).toBe("12:15");
  });

  it("does not generate pickup slots when closed", () => {
    const date = new Date("2026-12-26T10:00:00Z");

    expect(getAvailablePickupSlots(date)).toEqual([]);
  });

  it("accepts a valid same-day pickup time", () => {
    expect(
      isValidPickupTime("2026-12-26", "14:00", now)
    ).toBe(true);
  });

  it("rejects next-day pickup", () => {
    expect(
      isValidPickupTime("2026-12-27", "14:00", now)
    ).toBe(false);
  });

  it("rejects pickup times in the past", () => {
    expect(
      isValidPickupTime("2026-12-26", "11:45", now)
    ).toBe(false);
  });

  it("rejects pickup after closing time", () => {
    expect(
      isValidPickupTime("2026-12-26", "18:00", now)
    ).toBe(false);
  });
});
