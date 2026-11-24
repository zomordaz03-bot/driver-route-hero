import { describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (o: unknown) => o }));
import { Route } from "./auth.otp";

describe("review account OTP", () => {
  it("refuses to issue a reset code for the review account", async () => {
    process.env["OTP_SECRET"] = "test-secret";
    const r = Route as unknown as { server: { handlers: { POST: (a: { request: Request }) => Promise<Response> } } };
    const res = await r.server.handlers.POST({ request: new Request("http://x", { method: "POST", body: JSON.stringify({ email: "driver-review@aho-eg.com", purpose: "reset" }) }) });
    expect(res.status).toBe(403);
    expect(JSON.stringify(await res.json())).not.toContain("token");
  });
});
