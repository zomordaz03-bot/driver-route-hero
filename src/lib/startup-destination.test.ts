import { expect, it } from "vitest";
import { startupDestination } from "./startup-destination";

it("opens the onboarding gallery first for a signed-out driver", () => {
  expect(startupDestination(null)).toBe("/onboarding");
  expect(startupDestination("")).toBe("/onboarding");
});

it("preserves direct home entry for a saved sign-in", () => {
  expect(startupDestination("test-session")).toBe("/home");
});