import { describe, expect, it } from "vitest";
import { isAllowedProxyPath } from "../routes/api/proxy.$";

describe("proxy allowlist", () => {
  it("allows driver app paths", () => {
    for (const p of ["auth/login", "auth/oauth/google", "auth/oauth/apple", "rider/orders/abc/accept", "orders/available", "config/rider", "zones", "rider/stream"]) expect(isAllowedProxyPath(p)).toBe(true);
  });
  it("blocks other backend areas and traversal", () => {
    for (const p of ["admin/users", "customers", "rider/../admin", "rider%2F..%2Fadmin", "", "config/secret"]) expect(isAllowedProxyPath(p)).toBe(false);
  });
});
