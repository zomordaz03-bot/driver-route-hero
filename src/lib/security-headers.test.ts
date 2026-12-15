import { expect, it } from "vitest";
import { APP_CSP } from "./security-headers";
it("denies arbitrary script and connection origins without enabling eval", () => {
  const directives = new Map(APP_CSP.split("; ").map((part) => { const [name, ...values] = part.split(" "); return [name, values]; }));
  expect(directives.get("default-src")).toEqual(["'self'"]);
  expect(directives.get("script-src")).not.toContain("https:");
  expect(directives.get("script-src")).not.toContain("'unsafe-eval'");
  expect(directives.get("connect-src")).not.toContain("*");
  expect(directives.get("frame-ancestors")).toEqual(["'none'"]);
});
it("allows only explicit Google and Apple identity SDK sources", () => {
  expect(APP_CSP).toContain("https://accounts.google.com/gsi/client");
  expect(APP_CSP).toContain("https://appleid.cdn-apple.com");
  expect(APP_CSP).toContain("https://appleid.apple.com");
  expect(APP_CSP).not.toContain("*.google.com");
});