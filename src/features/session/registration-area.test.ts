import { describe, expect, it } from "vitest";
import { REGISTRATION_AREAS, registrationAreaFields } from "./registration-area";

describe("current registration area choices", () => {
  it("offers only Gamaliya and Manzala", () => {
    expect([...REGISTRATION_AREAS]).toEqual(["الجمالية", "المنزلة"]);
    expect(registrationAreaFields("المنصورة")).toBeNull();
    expect(registrationAreaFields("")).toBeNull();
  });
  it("preserves the selected area and its governorate for registration", () => {
    expect(registrationAreaFields("الجمالية")).toEqual({ city: "الدقهلية", center: "الجمالية" });
    expect(registrationAreaFields("المنزلة")).toEqual({ city: "الدقهلية", center: "المنزلة" });
  });
});