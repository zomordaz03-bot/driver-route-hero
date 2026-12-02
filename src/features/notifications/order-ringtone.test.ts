import { afterEach, beforeEach, expect, it, vi } from "vitest";
const prefs = vi.hoisted(() => ({ value: { order_new: true, sound: false, vibrate: true } }));
vi.mock("./preferences", () => ({ getPreferences: () => prefs.value }));
import { RING_DURATION_MS, isOrderRinging, startOrderRingtone, stopOrderRingtone } from "./order-ringtone";

const vibrate = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  vibrate.mockReset();
  vi.stubGlobal("window", {});
  vi.stubGlobal("navigator", { vibrate });
  prefs.value = { order_new: true, sound: false, vibrate: true };
});
afterEach(() => { stopOrderRingtone(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it("keeps vibrating for 20 seconds then stops by itself", () => {
  startOrderRingtone();
  expect(isOrderRinging()).toBe(true);
  vi.advanceTimersByTime(10_000);
  expect(vibrate.mock.calls.length).toBeGreaterThan(2);
  vi.advanceTimersByTime(RING_DURATION_MS - 10_000);
  expect(isOrderRinging()).toBe(false);
  expect(vibrate).toHaveBeenLastCalledWith(0);
});

it("stays silent when the driver turned order alerts off", () => {
  prefs.value = { order_new: false, sound: true, vibrate: true };
  startOrderRingtone();
  expect(isOrderRinging()).toBe(false);
  expect(vibrate).not.toHaveBeenCalledWith(expect.any(Array));
});