import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(__dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

describe("OTP codes come only from the official backend", () => {
  it("the rider server has no OTP send/verify routes of its own", () => {
    expect(existsSync(join(root, "routes/api/auth.otp.ts"))).toBe(false);
    expect(existsSync(join(root, "routes/api/auth.reset-password.ts"))).toBe(false);
    expect(existsSync(join(root, "features/session/email-otp.server.ts"))).toBe(false);
    expect(read("routeTree.gen.ts")).not.toContain("/api/auth/otp");
  });
  it("never stores or autofills a code echoed by the server", () => {
    expect(read("data/api/aho-data-source.ts")).not.toContain("localStore.set(DEV_OTP_KEY");
    expect(read("routes/otp.tsx")).not.toContain("DEV_OTP_KEY");
  });
  it("no Twilio credentials are used in the rider app", () => {
    for (const f of ["data/api/aho-data-source.ts", "routes/api/proxy.$.ts"]) expect(read(f)).not.toMatch(/TWILIO_/);
  });
});
