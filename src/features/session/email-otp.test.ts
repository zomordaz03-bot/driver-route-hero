import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { checkOtpToken, checkProof, consumeProof, issueOtpToken, issueProof, sendOtpEmail } from "./email-otp.server";

beforeAll(() => {
  process.env["OTP_SECRET"] = "test-secret-for-otp-signing-0123456789";
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("email OTP", () => {
  it("sends OTP from the verified AHO domain even with an old sender override", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-gateway-key");
    vi.stubEnv("RESEND_API_KEY", "test-connection-key");
    vi.stubEnv("RESEND_FROM", "AHO Driver <noreply@milestone-tc.com>");
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ id: "test-email" }));
    vi.stubGlobal("fetch", fetchMock);
    await sendOtpEmail("delivered@resend.dev", "123456");
    const request = fetchMock.mock.calls[0]?.[1];
    expect(request).toBeDefined();
    const body = JSON.parse(request.body);
    expect(body.from).toBe("AHO Driver <noreply@aho-eg.com>");
    expect(body.to).toEqual(["delivered@resend.dev"]);
  });
  it("accepts the right code within 10 minutes", async () => {
    const now = Date.now();
    const token = await issueOtpToken("Driver@Mail.com", "register", "123456", now);
    expect(await checkOtpToken("driver@mail.com", "register", "123456", token, now + 9 * 60_000)).toEqual({ ok: true });
  });
  it("rejects a wrong code", async () => {
    const token = await issueOtpToken("a@b.com", "register", "123456");
    expect((await checkOtpToken("a@b.com", "register", "654321", token)).ok).toBe(false);
  });
  it("rejects after 10 minutes", async () => {
    const now = Date.now();
    const token = await issueOtpToken("a@b.com", "reset", "123456", now);
    expect((await checkOtpToken("a@b.com", "reset", "123456", token, now + 11 * 60_000)).ok).toBe(false);
  });
  it("does not let a register code reset a password", async () => {
    const token = await issueOtpToken("a@b.com", "register", "123456");
    expect((await checkOtpToken("a@b.com", "reset", "123456", token)).ok).toBe(false);
  });
  it("reset proof is bound to the email", async () => {
    const proof = await issueProof("a@b.com", "reset");
    expect(await checkProof("a@b.com", "reset", proof)).toBe(true);
    expect(await checkProof("x@b.com", "reset", proof)).toBe(false);
    expect(await consumeProof("a@b.com", "reset", proof)).toBe(true);
    expect(await consumeProof("a@b.com", "reset", proof)).toBe(false);
  });
});

describe("OTP transport", () => {
  it("retries transient direct failures once with the same message and idempotency key", async () => {
    vi.stubEnv("RESEND_DIRECT_API_KEY", "direct-test");
    vi.stubEnv("RESEND_API_KEY", "connector-only");
    const send = vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ id: "accepted" }));
    vi.stubGlobal("fetch", send);
    await sendOtpEmail("rider@example.com", "012345");
    expect(send).toHaveBeenCalledTimes(2);
    const [url, first] = send.mock.calls[0]!;
    const [, second] = send.mock.calls[1]!;
    expect(url).toBe("https://api.resend.com/emails");
    expect(first.headers.Authorization).toBe("Bearer direct-test");
    expect(first.headers["X-Connection-Api-Key"]).toBeUndefined();
    expect(first.headers["Idempotency-Key"]).toBeTruthy();
    expect(first.headers["Idempotency-Key"]).toBe(second.headers["Idempotency-Key"]);
    expect(first.body).toBe(second.body);
    expect(JSON.parse(first.body).subject).not.toContain("012345");
    expect(JSON.parse(first.body).text).toContain("012345");
  });
  it.each([200, 403, 429, 502])("fails closed without duplicate gateway delivery on %i", async status => {
    vi.stubEnv("RESEND_DIRECT_API_KEY", "");
    vi.stubEnv("LOVABLE_API_KEY", "gateway");
    vi.stubEnv("RESEND_API_KEY", "connection");
    const send = vi.fn().mockResolvedValue(Response.json({ error: "rejected" }, { status }));
    vi.stubGlobal("fetch", send);
    await expect(sendOtpEmail("rider@example.com", "123456")).rejects.toMatchObject({ status });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]).toBe("https://connector-gateway.lovable.dev/resend/emails");
  });
});
