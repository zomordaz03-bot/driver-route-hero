import { describe, expect, it } from "vitest";
import { DRIVER_REVIEW_HOURS, isDriverActivated, requireDriverActivation } from "./driver-review-policy";

describe("manual driver activation", () => {
  it("sets the review window to 48 hours without automatic activation", () => {
    expect(DRIVER_REVIEW_HOURS).toBe(48);
    expect(isDriverActivated({ documentsVerified: false })).toBe(false);
  });
  it("requires explicit approval before receiving orders", () => {
    expect(() => requireDriverActivation({ documentsVerified: false })).toThrow();
    expect(() => requireDriverActivation({})).toThrow();
    expect(() => requireDriverActivation(null)).toThrow();
    expect(() => requireDriverActivation({ documentsVerified: true })).not.toThrow();
  });
});