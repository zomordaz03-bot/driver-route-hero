import { afterEach, beforeEach, expect, it, vi } from "vitest";
const prefs = vi.hoisted(() => ({ value: { order_new: true, sound: false, vibrate: true } }));
vi.mock("./preferences", () => ({ getPreferences: () => prefs.value }));
import { RING_DURATION_MS, ringDurationFor, isOrderRinging, startOrderRingtone, stopOrderRingtone } from "./order-ringtone";

const vibrate = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  vibrate.mockReset();
  vi.stubGlobal("window", {});
  vi.stubGlobal("navigator", { vibrate });
  prefs.value = { order_new: true, sound: false, vibrate: true };
});
afterEach(() => { stopOrderRingtone(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it("keeps vibrating for the 30-second countdown then stops by itself", () => {
  startOrderRingtone();
  expect(isOrderRinging()).toBe(true);
  expect(RING_DURATION_MS).toBe(30_000);
  vi.advanceTimersByTime(10_000);
  expect(vibrate.mock.calls.length).toBeGreaterThan(2);
  vi.advanceTimersByTime(19_000);
  expect(isOrderRinging()).toBe(true);
  vi.advanceTimersByTime(RING_DURATION_MS - 29_000);
  expect(isOrderRinging()).toBe(false);
  expect(vibrate).toHaveBeenLastCalledWith(0);
});

it("stays silent when the driver turned order alerts off", () => {
  prefs.value = { order_new: false, sound: true, vibrate: true };
  startOrderRingtone();
  expect(isOrderRinging()).toBe(false);
  expect(vibrate).not.toHaveBeenCalledWith(expect.any(Array));
});

it("rings until the offer deadline, within safe bounds", () => {
  const now = Date.parse("2026-12-19T10:00:00Z");
  expect(ringDurationFor([undefined], now)).toBe(30_000);
  expect(ringDurationFor(["2026-12-19T10:00:25Z", "2026-12-19T10:00:40Z"], now)).toBe(25_000);
  expect(ringDurationFor(["2026-12-19T10:05:00Z"], now)).toBe(45_000);
  expect(ringDurationFor(["2026-12-19T09:59:00Z"], now)).toBe(30_000);
});

it("stops the moment the driver answers", () => {
  startOrderRingtone();
  stopOrderRingtone();
  expect(isOrderRinging()).toBe(false);
});
