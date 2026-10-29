import { describe, expect, it } from "vitest";
import { backDestination } from "./back-navigation";

describe("back navigation", () => {
  it("returns to the previous screen when app history exists", () => {
    expect(backDestination("/wallet", true)).toEqual({ kind: "history" });
  });
  it("returns direct opened protected screens to home", () => {
    for (const path of ["/orders/123", "/navigate/123", "/wallet/withdraw", "/verification", "/settings"]) {
      expect(backDestination(path, false)).toEqual({ kind: "replace", to: "/home" });
    }
  });
  it("returns authentication and policy screens to login without leaving the app", () => {
    for (const path of ["/register", "/otp", "/forgot-password", "/onboarding", "/privacy", "/terms"]) {
      expect(backDestination(path, false)).toEqual({ kind: "replace", to: "/login" });
    }
  });
  it("keeps home at the root instead of reopening splash", () => {
    expect(backDestination("/home", false)).toEqual({ kind: "root" });
    expect(backDestination("/", true)).toEqual({ kind: "replace", to: "/login" });
  });
  it("gives login a visible safe back destination", () => {
    expect(backDestination("/login", false)).toEqual({ kind: "replace", to: "/onboarding" });
  });
});