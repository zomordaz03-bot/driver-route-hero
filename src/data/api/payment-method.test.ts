import { describe, expect, it } from "vitest";
import { mapPaymentMethod } from "./mappers";

describe("mapPaymentMethod", () => {
  it("treats wallet and online payments as already paid", () => {
    for (const m of ["card", "wallet", "WALLET", "aho_pay", "online", "easykash"]) expect(mapPaymentMethod(m)).toBe("card");
  });
  it("keeps cash and missing values as cash", () => {
    for (const m of ["cash", undefined, null, ""]) expect(mapPaymentMethod(m)).toBe("cash");
  });
});
