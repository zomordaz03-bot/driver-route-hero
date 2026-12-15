import { afterEach, expect, it, vi } from "vitest";
import { requestRegistrationCode, requestResetCode, resetWithCode } from "./email-otp";

afterEach(() => vi.unstubAllGlobals());

it("uses separate official code purposes without session credentials or the local email gateway", async () => {
  const send = vi.fn().mockImplementation(async () => Response.json({ ok: true, data: { sent: true, resendAfterSeconds: 90 } }));
  vi.stubGlobal("fetch", send);
  const email = "rider@example.com";
  const target = { kind: "email", email } as const;
  expect(await requestRegistrationCode(" Rider@Example.com ")).toMatchObject({ resendAfterSeconds: 90 });
  await requestResetCode(target);
  await resetWithCode(target, "012345", "test-only-password");
  expect(send.mock.calls.map(([url, init]) => [url, JSON.parse(init.body)])).toEqual([
    ["/api/proxy/auth/request-otp", { email, purpose: "register" }],
    ["/api/proxy/auth/forgot-password", { email }],
    ["/api/proxy/auth/reset-password", { email, code: "012345", newPassword: "test-only-password" }],
  ]);
  for (const [, init] of send.mock.calls) {
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("omit");
    expect(new Headers(init.headers).has("Authorization")).toBe(false);
  }
});

it("keeps WhatsApp as the phone channel", async () => {
  const send = vi.fn().mockResolvedValue(Response.json({ ok: true }));
  vi.stubGlobal("fetch", send);
  await requestResetCode({ kind: "phone", phone: "01012345678" });
  expect(JSON.parse(send.mock.calls[0]?.[1].body)).toEqual({ phone: "01012345678", channel: "whatsapp" });
});

it.each([{ ok: false }, { data: { sent: false } }, {}, { success: false }])("stops when sending fails %j", async body => {
  const send = vi.fn().mockResolvedValue(Response.json(body));
  vi.stubGlobal("fetch", send);
  await expect(requestRegistrationCode("test@example.com")).rejects.toThrow();
  expect(send).toHaveBeenCalledTimes(1);
});

it("keeps the review account out of password recovery", () => {
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  expect(() => requestResetCode({ kind: "email", email: " Driver-Review@aho-eg.com " })).toThrow();
  expect(send).not.toHaveBeenCalled();
});

it("does not treat a nested rejection as a password change", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ ok: true, data: { success: false } })));
  await expect(resetWithCode({ kind: "email", email: "test@example.com" }, "012345", "test-only-password")).rejects.toThrow();
});
