import { describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (o: unknown) => o }));
import { Route } from "../routes/api/auth.apple.callback";

type Handler = (a: { request: Request }) => Promise<Response>;
const handlers = (Route as unknown as { server: { handlers: { POST: Handler; GET: Handler } } })
  .server.handlers;
const JWT = "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl";

describe("Apple Return URL", () => {
  it("redirects Apple's form_post back into the app", async () => {
    const body = new URLSearchParams({
      state: "3f1c2a8e-1111-4222-8333-944455556666",
      id_token: JWT,
      code: "c.0.abc",
      user: "{}",
    });
    const res = await handlers.POST({
      request: new Request("https://server-driver.aho-server.online/api/auth/apple/callback", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body,
      }),
    });
    expect(res.status).toBe(303);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const location = new URL(res.headers.get("location") ?? "");
    expect(location.protocol).toBe("aho-driver:");
    expect(location.searchParams.get("success")).toBe("true");
    expect(location.searchParams.get("id_token")).toBe(JWT);
  });

  it("never turns a direct visit into a success link", async () => {
    const res = await handlers.GET({
      request: new Request(
        `https://x/api/auth/apple/callback?state=abcdefgh&id_token=${JWT}&code=c`,
      ),
    });
    const location = new URL(res.headers.get("location") ?? "");
    expect(location.searchParams.get("success")).toBe("false");
    expect(location.searchParams.get("id_token")).toBeNull();
  });
});
