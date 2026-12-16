import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = join(__dirname, "../..");
const read = (p: string) => readFileSync(join(src, p), "utf8");

describe("auth screens design", () => {
  it("login has no duplicate logo in the header", () => {
    expect(read("routes/login.tsx")).toContain("<AuthShell logo={false}>");
  });
  it("register, reset and OTP share the same hero", () => {
    for (const f of ["routes/register.tsx", "routes/forgot-password.tsx", "routes/otp.tsx"]) expect(read(f)).toContain("<AuthHero");
  });
  it("sign-up shows Google/Apple first, then an 'or' line before the form", () => {
    expect(read("routes/register.tsx")).toContain('divider="after"');
  });
  it("auth fields and buttons share one height and radius", () => {
    const css = read("styles.css");
    expect(css).toContain(".auth-screen input:not");
    expect(css).toContain(".auth-social-btn");
  });
});
