import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";

const home = readFileSync(join(__dirname, "../routes/_authenticated/home.tsx"), "utf8");

describe("rider home and numbers", () => {
  it("status line matches the selected status (busy is not shown as available)", () => {
    expect(home).toContain('driver?.availability === "busy" ? t("status.busy") : t("status.online")');
  });
  it("no second logo row under the header", () => {
    expect(home).not.toContain("<AhoLogo");
  });
  it("Arabic UI uses one digit style (Western digits) everywhere", () => {
    const hits = execSync(`grep -rln '"ar-EG"' ${join(__dirname, "..")} --include=*.ts --include=*.tsx || true`).toString()
      .split("\n").filter((f) => f && !f.includes(".test."));
    expect(hits).toEqual([]);
  });
});
