import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../..");

/**
 * Push delivery depends on one thing: the Firebase config bundled in
 * android/app/google-services.json must describe exactly the same application
 * id the build actually ships. A mismatch either fails the Gradle build or
 * leaves the driver silently unreachable for order alerts, so the pairing is
 * asserted here instead of discovered on a device.
 */
describe("android firebase bundling", () => {
  const servicesPath = resolve(repoRoot, "android/app/google-services.json");

  it("ships a google-services.json for this app", () => {
    expect(existsSync(servicesPath)).toBe(true);
  });

  it("lists the same application id as the Gradle build", () => {
    const services = JSON.parse(readFileSync(servicesPath, "utf8")) as {
      client?: Array<{ client_info?: { android_client_info?: { package_name?: string } } }>;
    };
    const packages = (services.client ?? [])
      .map((client) => client.client_info?.android_client_info?.package_name)
      .filter((value): value is string => Boolean(value));

    const gradle = readFileSync(resolve(repoRoot, "android/app/build.gradle"), "utf8");
    const applicationId = /applicationId\s+"([^"]+)"/.exec(gradle)?.[1];

    expect(applicationId).toBeTruthy();
    expect(packages).toContain(applicationId);
  });

  it("uses the same id as the Capacitor shell config", () => {
    const capacitor = readFileSync(resolve(repoRoot, "capacitor.config.ts"), "utf8");
    const appId = /appId:\s*"([^"]+)"/.exec(capacitor)?.[1];
    const services = JSON.parse(readFileSync(servicesPath, "utf8")) as {
      client?: Array<{ client_info?: { android_client_info?: { package_name?: string } } }>;
    };
    const packages = (services.client ?? []).map(
      (client) => client.client_info?.android_client_info?.package_name,
    );

    expect(appId).toBeTruthy();
    expect(packages).toContain(appId);
  });
});
