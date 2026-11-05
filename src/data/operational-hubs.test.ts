import { describe, expect, it } from "vitest";
import { DAKAHLIA_HUBS } from "./dakahlia-zones";
import { operationalCity, isOperationalHub } from "./operational-hubs";
describe("AHO operating hubs", () => {
  it("retains only Gamaliya and Manzala", () => { expect(DAKAHLIA_HUBS.map(h => h.name)).toEqual(["الجمالية", "المنزلة"]); expect(isOperationalHub({ code: "mansoura", name: "المنصورة" })).toBe(false); });
  it("does not invent a driver assignment", () => { expect(operationalCity("القاهرة")).toBeNull(); expect(operationalCity("el-manzala")).toBe("المنزلة"); });
});