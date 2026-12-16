import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("toasts stay below the status bar", () => {
  it("uses a safe-area top offset on all screen sizes", () => {
    const src = readFileSync(join(__dirname, "sonner.tsx"), "utf8");
    expect(src).toContain("env(safe-area-inset-top");
    expect(src).toContain("offset={{ top: TOAST_TOP }}");
    expect(src).toContain("mobileOffset={{ top: TOAST_TOP");
  });
});
