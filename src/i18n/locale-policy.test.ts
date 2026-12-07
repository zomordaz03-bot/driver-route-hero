import { afterEach, describe, expect, it, vi } from "vitest";
import { localStore } from "@/lib/storage";
import { LOCALE_KEY, savedLocale, localeDirection } from "./locale-policy";

afterEach(() => vi.restoreAllMocks());

describe("driver language preference", () => {
  it("restores English after reopening instead of resetting to Arabic", () => {
    const read = vi.spyOn(localStore, "get").mockReturnValue("en");
    expect(savedLocale()).toBe("en");
    expect(read).toHaveBeenCalledWith(LOCALE_KEY);
    expect(localeDirection(savedLocale())).toBe("ltr");
  });

  it("uses Arabic and right-to-left for an invalid saved preference", () => {
    vi.spyOn(localStore, "get").mockReturnValue("invalid");
    expect(savedLocale()).toBe("ar");
    expect(localeDirection(savedLocale())).toBe("rtl");
  });
});