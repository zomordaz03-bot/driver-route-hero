import { describe, expect, it } from "vitest";
import { browserMapToken, MAP_PERFORMANCE } from "./map-performance";

describe("browser map configuration", () => {
  it("accepts public and backend-issued temporary display tokens only", () => {
    expect(browserMapToken(" pk.public ")).toBe("pk.public");
    expect(browserMapToken("tk.temporary")).toBe("tk.temporary");
    expect(browserMapToken("sk.private")).toBe("");
    expect(browserMapToken(undefined)).toBe("");
  });
  it("bounds tile memory and honors provider expiry", () => {
    expect(MAP_PERFORMANCE.minTileCacheSize).toBe(32);
    expect(MAP_PERFORMANCE.maxTileCacheSize).toBe(128);
    expect(MAP_PERFORMANCE.refreshExpiredTiles).toBe(true);
  });
});