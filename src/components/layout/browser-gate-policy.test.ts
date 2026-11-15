import { describe, expect, it } from "vitest";
import { isAllowedClient } from "./browser-gate-policy";

const base = { hostname: "server-driver.aho-server.online", inFrame: false, capacitorNative: false, reactNativeWebView: false };

describe("browser gate", () => {
  it("blocks Chrome on Android", () => {
    expect(isAllowedClient({ ...base, userAgent: "Mozilla/5.0 (Linux; Android 13; SM-A5) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36" })).toBe(false);
  });
  it("allows older APK WebView", () => {
    expect(isAllowedClient({ ...base, userAgent: "Mozilla/5.0 (Linux; Android 13; SM-A5; wv) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36" })).toBe(true);
  });
  it("allows Capacitor native", () => {
    expect(isAllowedClient({ ...base, userAgent: "x", capacitorNative: true })).toBe(true);
  });
  it("blocks desktop browser", () => {
    expect(isAllowedClient({ ...base, userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36" })).toBe(false);
  });
  it("allows editor preview iframe", () => {
    expect(isAllowedClient({ ...base, userAgent: "Mozilla/5.0 Chrome/120 Safari/537.36", inFrame: true })).toBe(true);
  });
  it("opens the public AHO account deletion page in a desktop browser", () => {
    expect(isAllowedClient({ ...base, pathname: "/delete-account", userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36" })).toBe(true);
  });
  it("does not expose private app screens through the public deletion exception", () => {
    expect(isAllowedClient({ ...base, pathname: "/home", userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36" })).toBe(false);
    expect(isAllowedClient({ ...base, pathname: "/delete-account-anything", userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36" })).toBe(false);
  });
});
