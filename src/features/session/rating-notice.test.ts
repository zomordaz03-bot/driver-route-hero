import { expect, it } from "vitest";
import { ratingNotice } from "./rating-notice";

const driver = (rating: number, ratingCount?: number, rated = true) => ({ id: "d1", rating, rated, ratingCount });

it("stays quiet on the first reading and records the baseline", () => {
  expect(ratingNotice(null, driver(4.9, 10))).toEqual({ notify: false, seen: { driverId: "d1", rating: 4.9, count: 10 } });
});

it("celebrates a new review that keeps the rating excellent", () => {
  expect(ratingNotice({ driverId: "d1", rating: 4.9, count: 10 }, driver(4.9, 11)).notify).toBe(true);
  expect(ratingNotice({ driverId: "d1", rating: 4.7, count: null }, driver(4.85)).notify).toBe(true);
});

it("stays quiet for no new review, a lower rating or a rating below excellent", () => {
  expect(ratingNotice({ driverId: "d1", rating: 4.9, count: 10 }, driver(4.9, 10)).notify).toBe(false);
  expect(ratingNotice({ driverId: "d1", rating: 4.95, count: 10 }, driver(4.85, 11)).notify).toBe(false);
  expect(ratingNotice({ driverId: "d1", rating: 4.2, count: 10 }, driver(4.4, 11)).notify).toBe(false);
});

it("ignores a driver the server has not rated and another account's baseline", () => {
  expect(ratingNotice(null, driver(5, undefined, false))).toEqual({ notify: false, seen: null });
  expect(ratingNotice({ driverId: "other", rating: 4.0, count: 3 }, driver(4.9, 4)).notify).toBe(false);
});
