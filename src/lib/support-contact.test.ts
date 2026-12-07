import { expect, it, vi } from "vitest";
import { DRIVER_SUPPORT_PHONE_DISPLAY, DRIVER_SUPPORT_EMAIL, DRIVER_SUPPORT_MAILTO, DRIVER_SUPPORT_TEL, supportTel } from "./support-contact";

it("calls the official 01114300074 support number", () => {
  expect(DRIVER_SUPPORT_PHONE_DISPLAY).toBe("01114300074");
  expect(DRIVER_SUPPORT_TEL).toBe("tel:+201114300074");
  expect(supportTel()).toBe("tel:+201114300074");
});

it("emails the official Support@aho-eg.com address", () => {
  expect(DRIVER_SUPPORT_EMAIL).toBe("Support@aho-eg.com");
  expect(DRIVER_SUPPORT_MAILTO).toBe("mailto:Support@aho-eg.com");
});

it("never restores the old cached support number", () => {
  const getItem = vi.fn(() => JSON.stringify("+201286600608"));
  vi.stubGlobal("window", { localStorage: { getItem } });
  try {
    expect(supportTel()).toBe("tel:+201114300074");
    expect(getItem).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});