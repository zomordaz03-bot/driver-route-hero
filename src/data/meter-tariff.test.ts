// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { meterFare } from "./meter-tariff";

describe("meter tariff", () => {
  it("charges only the opening fare inside the included kilometres", () => {
    expect(meterFare(1.5, null).fare).toBe(15);
  });
  it("adds the per-km price after the included kilometres", () => {
    // 15 + (7 - 2) × 4 = 35
    expect(meterFare(7, null).fare).toBe(35);
  });
  it("switches to the remote tariff from 15 km", () => {
    // 35 + (16 - 3) × 6 = 113
    const r = meterFare(16, null);
    expect(r.tariff.code).toBe("remote");
    expect(r.fare).toBe(113);
  });
  it("prices named remote zones with the remote tariff even when close", () => {
    const r = meterFare(2, "جمصة");
    expect(r.tariff.code).toBe("remote");
    expect(r.fare).toBe(40);
  });
});

import { localStore } from "@/lib/storage";
import { SERVER_RATES_KEY } from "./meter-tariff";
describe("dashboard rates", () => {
  it("uses server base fee and per-km rate", () => {
    localStore.set(SERVER_RATES_KEY, { baseFee: 20, perKm: 5 });
    expect(meterFare(4, null).fare).toBe(30);
    localStore.remove?.(SERVER_RATES_KEY);
  });
});
