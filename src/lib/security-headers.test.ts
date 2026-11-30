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