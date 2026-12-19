import { describe, expect, it } from "vitest";
import { isTrackedStatus, secondsToExpiry, trackingHeaders, trackingIntervalMs, trackingLeg } from "./background-tracking";
import { nativeLocationBody } from "./native-location";

describe("background tracking policy", () => {
  it("sends a position every 20 to 30 seconds whatever the server asks", () => {
    expect(trackingIntervalMs(0)).toBe(20_000);
    expect(trackingIntervalMs(6)).toBe(20_000);
    expect(trackingIntervalMs(25)).toBe(25_000);
    expect(trackingIntervalMs(120)).toBe(30_000);
  });
  it("tracks only between accepting and handing over", () => {
    expect(isTrackedStatus("accepted")).toBe(true);
    expect(isTrackedStatus("on_the_way")).toBe(true);
    for (const status of ["offered", "pending", "delivered", "cancelled", "rejected"] as const) expect(isTrackedStatus(status)).toBe(false);
    expect(isTrackedStatus(undefined)).toBe(false);
  });
  it("names the leg the customer map follows", () => {
    expect(trackingLeg("arrived_pickup")).toBe("pickup");
    expect(trackingLeg("picked_up")).toBe("dropoff");
    expect(trackingHeaders("tok", "o1", "dropoff")).toEqual({ Authorization: "Bearer tok", "X-Order-Id": "o1", "X-Order-Leg": "dropoff" });
  });
  it("reads token expiry and ignores opaque tokens", () => {
    const jwt = `a.${btoa(JSON.stringify({ exp: 1_000 }))}.c`;
    expect(secondsToExpiry(jwt, 900_000)).toBe(100);
    expect(secondsToExpiry("opaque-token")).toBeNull();
  });
});

describe("native location mapping", () => {
  const now = Date.parse("2026-12-19T10:00:00Z");
  it("maps a native fix to the rider location contract", () => {
    const mapped = nativeLocationBody({ latitude: 31.18, longitude: 31.86, accuracy: 8, bearing: 90, speed: 6, time: now - 5_000, source: "native" }, { orderId: "ord_1", leg: "dropoff", now });
    expect(mapped?.body).toEqual({
      orderId: "ord_1",
      points: [{ lat: 31.18, lng: 31.86, accuracy: 8, heading: 90, speed: 6, recordedAt: "2026-12-19T09:59:55.000Z" }],
      leg: "to_customer",
    });
  });
  it("refuses impossible, empty and stale positions", () => {
    expect(nativeLocationBody({ latitude: 131, longitude: 31 }, { now })).toBeNull();
    expect(nativeLocationBody({ latitude: 0, longitude: 0 }, { now })).toBeNull();
    expect(nativeLocationBody({ latitude: 31, longitude: 31, time: now - 11 * 60_000 }, { now })).toBeNull();
    expect(nativeLocationBody("x", { now })).toBeNull();
  });
  it("drops an order id that is not a plain identifier", () => {
    const mapped = nativeLocationBody({ latitude: 31, longitude: 31 }, { orderId: "../admin", now });
    expect(mapped?.orderId).toBeNull();
    expect(mapped?.body).not.toHaveProperty("orderId");
  });
});
