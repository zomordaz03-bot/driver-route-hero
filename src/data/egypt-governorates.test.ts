import { describe, expect, it } from "vitest";
import { EGYPT_GOVERNORATES, areasForGovernorate, isRegistrationArea } from "./egypt-governorates";

describe("nationwide driver registration", () => {
  it("offers all 27 Egyptian governorates with unique populated main areas", () => {
    expect(EGYPT_GOVERNORATES).toHaveLength(27);
    expect(new Set(EGYPT_GOVERNORATES.map((g) => g.name)).size).toBe(27);
    for (const g of EGYPT_GOVERNORATES) {
      expect(g.areas.length).toBeGreaterThan(0);
      expect(new Set(g.areas).size).toBe(g.areas.length);
    }
    expect(areasForGovernorate("القاهرة")).toContain("مدينة نصر");
    expect(areasForGovernorate("الإسكندرية")).toContain("المنتزه");
    expect(areasForGovernorate("الدقهلية")).toHaveLength(19);
  });
  it("does not keep an area from a different governorate", () => {
    expect(isRegistrationArea("الجيزة", "المنصورة")).toBe(false);
    expect(isRegistrationArea("الجيزة", "6 أكتوبر")).toBe(true);
  });
});