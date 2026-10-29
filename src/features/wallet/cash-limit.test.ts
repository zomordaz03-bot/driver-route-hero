import { describe, expect, it } from "vitest";
import { allowedUnderCashBlock, cashLimitFor, isCashBlocked } from "./cash-limit";

const DAY = 24 * 60 * 60 * 1000;
const now = Date.parse("2026-10-29T00:00:00Z");

describe("rider cash limit", () => {
  it("gives a new rider a 300 EGP limit", () => {
    expect(cashLimitFor(new Date(now - 3 * DAY).toISOString(), now)).toBe(300);
  });
  it("expands the limit to 2000 EGP after two weeks", () => {
    expect(cashLimitFor(new Date(now - 14 * DAY).toISOString(), now)).toBe(2000);
  });
  it("blocks cash once the limit is reached", () => {
    expect(isCashBlocked(299, 300)).toBe(false);
    expect(isCashBlocked(300, 300)).toBe(true);
  });
  it("hides cash-on-delivery orders but keeps prepaid ones during a cash block", () => {
    expect(allowedUnderCashBlock({ paymentMethod: "cash" }, true)).toBe(false);
    expect(allowedUnderCashBlock({ paymentMethod: "card" } as never, true)).toBe(true);
    expect(allowedUnderCashBlock({ paymentMethod: "cash" }, false)).toBe(true);
  });
});
