import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const source = readFileSync(join(__dirname, "api/aho-data-source.ts"), "utf8");

describe("phone OTP channel", () => {
  it("asks the backend to send phone codes on WhatsApp", () => {
    expect(source).toContain('export const OTP_CHANNEL = "whatsapp"');
    expect(source.match(/JSON\.stringify\(\{ phone, channel: OTP_CHANNEL \}\)/g)?.length).toBe(2);
  });
});
