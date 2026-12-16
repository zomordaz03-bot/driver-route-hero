import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNT_EMAIL_TAKEN, ACCOUNT_PHONE_TAKEN } from "./api/http";
import { englishCopy } from "@/i18n/english-copy";

describe("email/phone already on another account", () => {
  const http = readFileSync(join(__dirname, "api/http.ts"), "utf8");
  it("maps the server codes to a clear message", () => {
    for (const code of ["EMAIL_EXISTS", "PHONE_EXISTS", "PHONE_IN_USE", "EMAIL_IN_USE"]) expect(http).toMatch(new RegExp(`${code}: ACCOUNT_(EMAIL|PHONE)_TAKEN`));
  });
  it("has English versions", () => {
    expect(englishCopy[ACCOUNT_EMAIL_TAKEN]).toBeTruthy();
    expect(englishCopy[ACCOUNT_PHONE_TAKEN]).toBeTruthy();
  });
});
