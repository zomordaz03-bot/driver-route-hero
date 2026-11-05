import { describe, expect, it } from "vitest";
import { compensationModel, hasSalary, hasOrderEarnings } from "./compensation-mode";
describe("dashboard compensation models", () => {
  it("supports salary only", () => { expect(hasSalary(compensationModel("launch"))).toBe(true); expect(hasOrderEarnings(compensationModel("launch"))).toBe(false); });
  it("supports order earnings only", () => { expect(hasSalary(compensationModel("perOrder"))).toBe(false); expect(hasOrderEarnings(compensationModel("perOrder"))).toBe(true); });
  it("supports salary and order earnings together", () => { expect(hasSalary(compensationModel("both"))).toBe(true); expect(hasOrderEarnings(compensationModel("both"))).toBe(true); });
});