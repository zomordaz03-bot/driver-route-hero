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
