import { describe, expect, it } from "vitest";
import { hasFixedPickup, resolveStoreKind } from "./store-kind";

describe("store kind", () => {
  it("uses the server type first", () => {
    expect(resolveStoreKind({ type: "kiosk", name: "x" })).toBe("kiosk");
    expect(resolveStoreKind({ storeType: "mart" })).toBe("mart");
  });
  it("falls back to the exact store name", () => {
    expect(resolveStoreKind({ name: "AHO كشك" })).toBe("kiosk");
    expect(resolveStoreKind({ name: "AHO Mart" })).toBe("mart");
    expect(resolveStoreKind({ name: "صيدلية الشفاء" })).toBe("standard");
  });
  it("kiosk has no fixed pickup, mart does", () => {
    expect(hasFixedPickup({ storeKind: "kiosk" })).toBe(false);
    expect(hasFixedPickup({ storeKind: "mart" })).toBe(true);
    expect(hasFixedPickup({})).toBe(true);
  });
});
