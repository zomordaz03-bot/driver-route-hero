import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, getTokens, refresh, setTokens } from "./http";
import { localStore, secureStorage } from "@/lib/storage";
import { LOCALE_KEY } from "@/i18n/locale-policy";
const values = new Map<string, string>();
beforeEach(() => {
  vi.stubGlobal("window", { localStorage: { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k, v), removeItem: (k: string) => values.delete(k) } });
  setTokens({ accessToken: "old", refreshToken: "renew" });
});
afterEach(() => { values.clear(); vi.unstubAllGlobals(); });
describe("live session renewal", () => {
  it("requests English responses when the driver selects English without changing authentication", async () => {
    localStore.set(LOCALE_KEY, "en");
    const fetcher = vi.fn().mockResolvedValue(Response.json({ ok: true, data: {} }));
    vi.stubGlobal("fetch", fetcher);
    await api("/rider/me");
    const init = fetcher.mock.calls[0]?.[1] as RequestInit | undefined;
    const headers = new Headers(init?.headers);
    expect(headers.get("Accept-Language")).toBe("en");
    expect(headers.get("Authorization")).toBe("Bearer old");
  });
  it.each([{ accessToken: "new" }, { data: { accessToken: "new" } }, { data: { tokens: { accessToken: "new" } } }, { tokens: { accessToken: "new" } }])("accepts supported mobile renewal response %j", async (body) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(body)));
    expect(await refresh()).toBe(true);
    expect(getTokens()).toEqual({ accessToken: "new", refreshToken: "renew" });
  });
  it("retains login when expired access and temporary renewal failure coincide", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({ code: "SESSION_EXPIRED" }, { status: 401 })).mockResolvedValueOnce(Response.json({}, { status: 503 })));
    await expect(api("/rider/me")).rejects.toMatchObject({ status: 401 });
    expect(getTokens()?.refreshToken).toBe("renew");
    expect(secureStorage.getToken()).toBe("old");
  });
  it("honors the server explicitly rejecting renewal", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({}, { status: 401 })));
    expect(await refresh()).toBe(false);
    expect(getTokens()).toBeNull();
    expect(secureStorage.getToken()).toBeNull();
  });
});
describe("public recovery", () => {
  it.each(["/auth/forgot-password", "/auth/reset-password"])("rejects HTTP 200 failures on %s", async path => {
    const send = vi.fn().mockResolvedValue(Response.json({ success: false, error: { reason: "OTP_INVALID" } }));
    vi.stubGlobal("fetch", send);
    await expect(api(path, { method: "POST" })).rejects.toMatchObject({ serverCode: "OTP_INVALID" });
    const init = send.mock.calls[0]?.[1] as RequestInit;
    expect(init.credentials).toBe("omit");
    expect(new Headers(init.headers).has("Authorization")).toBe(false);
  });

  it("does not replay a code after a 401", async () => {
    const send = vi.fn().mockResolvedValue(Response.json({ ok: false }, { status: 401 }));
    vi.stubGlobal("fetch", send);
    await expect(api("/auth/reset-password", { method: "POST" })).rejects.toMatchObject({ status: 401 });
    expect(send).toHaveBeenCalledTimes(1);
  });
});

it("does not show a WhatsApp code prompt after a refused delivery", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ ok: true, data: { sent: false } })));
  await expect(api("/auth/forgot-password", { method: "POST" })).rejects.toThrow("تعذر إرسال الكود");
});
