import { describe, expect, it } from "vitest";
import { activeBottomNavDestination } from "./bottom-nav-policy";

describe("bottom navigation selection", () => {
  it.each([
    ["/home", "/home"],
    ["/orders/available", "/orders/available"],
    ["/earnings", "/earnings"],
    ["/notifications", "/notifications"],
    ["/profile", "/profile"],
  ])("selects %s", (pathname, destination) => {
    expect(activeBottomNavDestination(pathname)).toBe(destination);
  });

  it.each(["/orders/active", "/orders/dispatch", "/orders/AHO-123"])(
    "keeps Orders selected on %s",
    (pathname) => {
      expect(activeBottomNavDestination(pathname)).toBe("/orders/available");
    },
  );

  it("keeps Profile selected while editing it", () => {
    expect(activeBottomNavDestination("/profile/edit")).toBe("/profile");
  });

  it("keeps Earnings selected in the wallet section", () => {
    expect(activeBottomNavDestination("/wallet/withdraw")).toBe("/earnings");
  });

  it("does not select a tab for an unrelated screen or a partial path match", () => {
    expect(activeBottomNavDestination("/settings")).toBeNull();
    expect(activeBottomNavDestination("/orders-archive")).toBeNull();
  });
});
