import { afterEach, describe, expect, it, vi } from "vitest";
import { isSessionExpired, isRecentlyReauthenticated, markReauthenticated, touchSession } from "./security";
import { localStore, secureStorage } from "@/lib/storage";

const values = new Map<string, string>();
const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) };
afterEach(() => { values.clear(); vi.useRealTimers(); vi.unstubAllGlobals(); });
describe("persistent driver sign-in", () => {
  it("keeps the saved login after the app is closed for 7 and 90 days", () => {
    vi.stubGlobal("window", { localStorage: storage, sessionStorage: storage });
    vi.useFakeTimers();
    secureStorage.setToken("test-access");
    touchSession();
    for (const days of [7, 90]) {
      localStore.set("driver.security.lastActive", Date.now() - days * 86400000);
      expect(isSessionExpired()).toBe(false);
      expect(secureStorage.getToken()).toBe("test-access");
    }
  });
  it("still expires sensitive-action reauthentication after 15 minutes", () => {
    vi.stubGlobal("window", { localStorage: storage, sessionStorage: storage });
    vi.useFakeTimers(); markReauthenticated();
    expect(isRecentlyReauthenticated()).toBe(true);
    vi.advanceTimersByTime(15 * 60 * 1000);
    expect(isRecentlyReauthenticated()).toBe(false);
  });
});