import { describe, expect, it } from "vitest";
import { computeDemandNudge, FALLBACK_HUBS } from "./demand-nudge";

const gamaliya = FALLBACK_HUBS[0]!.center;
const mansoura = { lat: 31.0409, lng: 31.3785 };
const order = (lat: number, lng: number) => ({ store: { location: { lat, lng } } }) as never;

describe("demand nudge", () => {
  it("nudges toward the nearest hub when driver is far and no orders", () => {
    const n = computeDemandNudge(mansoura, [], FALLBACK_HUBS);
    expect(n?.kind).toBe("hub");
    expect(n?.hub.nameAr).toBe("الجمالية");
  });
  it("stays quiet inside the hub", () => {
    expect(computeDemandNudge(gamaliya, [], FALLBACK_HUBS)).toBeNull();
  });
  it("points to real open orders with their count", () => {
    const n = computeDemandNudge(mansoura, [order(31.16, 31.937), order(31.161, 31.938)], FALLBACK_HUBS);
    expect(n).toMatchObject({ kind: "orders", count: 2 });
    expect(n?.hub.nameAr).toBe("المنزلة");
  });
  it("stays quiet when an order is within 2 km", () => {
    expect(computeDemandNudge(gamaliya, [order(31.18, 31.87)], FALLBACK_HUBS)).toBeNull();
  });
});
