import { describe, expect, it } from "vitest";
import { resolveRegistrationZone, type ServiceZone } from "./registration-zone";

const zones: ServiceZone[] = [
  { code: "mansoura", nameAr: "المنصورة", hubId: { code: "mansoura", nameAr: "المنصورة" } },
  { code: "talkha", nameAr: "طلخا", hubId: { code: "mansoura", nameAr: "المنصورة" } },
  { code: "cairo", nameAr: "القاهرة", hubId: { code: "cairo", nameAr: "القاهرة" } },
  { code: "nasr-city", nameAr: "مدينة نصر", hubId: { code: "cairo", nameAr: "القاهرة" } },
  { code: "giza", nameAr: "الجيزة", hubId: { code: "giza", nameAr: "الجيزة" } },
];

describe("resolveRegistrationZone", () => {
  it("uses the typed area when the service knows it", () => {
    expect(resolveRegistrationZone(zones, "الدقهلية", "طلخا")).toBe("talkha");
    expect(resolveRegistrationZone(zones, "القاهرة", "مدينه نصر")).toBe("nasr-city");
  });

  it("falls back to the governorate's main zone for an unknown area (Cairo / الشرق)", () => {
    expect(resolveRegistrationZone(zones, "القاهرة", "الشرق")).toBe("cairo");
    expect(resolveRegistrationZone(zones, "الدقهلية", "قرية صغيرة")).toBe("mansoura");
  });

  it("never blocks sign-up for a governorate without a service zone", () => {
    expect(resolveRegistrationZone(zones, "أسوان", "إدفو")).toBe("cairo");
    expect(resolveRegistrationZone([], "أسوان", "")).toBe("cairo");
  });
});

import { toRatio } from "@/data/api/mappers";
describe("toRatio", () => {
  it("shows a 100 percent acceptance rate as 100%, not 10000%", () => {
    expect(toRatio(100)).toBe(1);
    expect(toRatio(0.85)).toBe(0.85);
  });
});
