import { describe, expect, it } from "vitest";
import { canReceiveOffers, isOpenOffer, offerSecondsRemaining } from "./offer-policy";

describe("shared driver offers", () => {
  it("offers a customer order to each available driver without an active delivery", () => {
    for (const driver of ["driver-one", "driver-two"]) {
      expect({ driver, eligible: canReceiveOffers("online", false, true) }.eligible).toBe(true);
    }
    expect(canReceiveOffers("offline", false)).toBe(false);
    expect(canReceiveOffers("busy", false)).toBe(false);
    expect(canReceiveOffers("on_delivery", true)).toBe(false);
    expect(canReceiveOffers("online", true)).toBe(false);
  });
  it("never offers orders before explicit admin activation", () => {
    expect(canReceiveOffers("online", false, false)).toBe(false);
    expect(canReceiveOffers("online", false)).toBe(false);
    expect(canReceiveOffers("online", false, true)).toBe(true);
  });
  it("stops offering an order after another driver accepts it", () => {
    expect(isOpenOffer({ status: "offered" })).toBe(true);
    expect(isOpenOffer({ status: "accepted" })).toBe(false);
    expect(isOpenOffer({ status: "cancelled" })).toBe(false);
  });
  it("uses the server expiry and never invents a local acceptance deadline", () => {
    expect(offerSecondsRemaining(undefined, 0)).toBeNull();
    expect(offerSecondsRemaining("1970-01-01T00:01:00Z", 15_000)).toBe(45);
    expect(isOpenOffer({ status: "offered", offerExpiresAt: "1970-01-01T00:01:00Z" }, 60_000)).toBe(false);
  });
});