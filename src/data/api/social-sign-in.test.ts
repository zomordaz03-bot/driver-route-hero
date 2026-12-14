import { afterEach, beforeEach, expect, it, vi } from "vitest";

const transport = vi.hoisted(() => {
  const state: { tokens: { accessToken?: string; refreshToken?: string } | null } = {
    tokens: null,
  };
  return {
    state,
    api: vi.fn(),
    setTokens: vi.fn((t: { accessToken?: string; refreshToken?: string }) => {
      state.tokens = t;
    }),
    clearTokens: vi.fn(() => {
      state.tokens = null;
    }),
    getTokens: vi.fn(() => state.tokens),
  };
});
vi.mock("./http", async (original) => ({
  ...(await original<typeof import("./http")>()),
  api: transport.api,
  setTokens: transport.setTokens,
  clearTokens: transport.clearTokens,
  getTokens: transport.getTokens,
}));
import { ApiError } from "./http";
import {
  cancelSocialRegistration,
  completeSocialRiderRegistration,
  getSocialRegistration,
  socialSignIn,
} from "./aho-data-source";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  transport.state.tokens = null;
  vi.stubGlobal("window", { localStorage: memoryStorage(), sessionStorage: memoryStorage() });
});
afterEach(() => vi.unstubAllGlobals());

it("signs an existing rider straight in with the driver app flag", async () => {
  transport.api.mockResolvedValue({
    user: { id: "r1", role: "rider" },
    tokens: { accessToken: "aho-access", refreshToken: "aho-refresh" },
  });
  const result = await socialSignIn("google", { idToken: "google-id-token" });
  expect(transport.api).toHaveBeenCalledWith(
    "/auth/oauth/google",
    expect.objectContaining({ method: "POST" }),
  );
  expect(JSON.parse(transport.api.mock.calls[0]?.[1].body)).toEqual({
    idToken: "google-id-token",
    app: "driver",
    client: "mobile",
  });
  expect(result.kind).toBe("session");
  if (result.kind === "session") expect(result.session.token).toBe("aho-access");
  expect(getSocialRegistration()).toBeNull();
});

it("keeps the base session and continues to rider sign-up when the server asks", async () => {
  transport.api.mockResolvedValue({
    user: { id: "c1", role: "customer", name: "منى علي", email: "Mona@icloud.com" },
    accessToken: "base-access",
    needsRiderRegistration: true,
  });
  const result = await socialSignIn("apple", {
    identityToken: "apple-jwt",
    nonce: "raw-nonce",
    fullName: "Mona",
  });
  expect(JSON.parse(transport.api.mock.calls[0]?.[1].body)).toMatchObject({
    identityToken: "apple-jwt",
    nonce: "raw-nonce",
    app: "driver",
  });
  expect(result).toEqual({
    kind: "needsRiderRegistration",
    draft: { provider: "apple", fullName: "منى علي", email: "mona@icloud.com" },
  });
  expect(transport.state.tokens).toEqual({ accessToken: "base-access" });
  expect(getSocialRegistration()).toEqual({
    provider: "apple",
    fullName: "منى علي",
    email: "mona@icloud.com",
  });

  cancelSocialRegistration();
  expect(getSocialRegistration()).toBeNull();
  expect(transport.state.tokens).toBeNull();
});

it("refuses a merchant account without leaving a session", async () => {
  transport.api.mockResolvedValue({
    user: { id: "m1", role: "merchant" },
    accessToken: "m-access",
    needsRiderRegistration: false,
  });
  await expect(socialSignIn("google", { idToken: "t" })).rejects.toThrow("مش حساب مندوب");
  expect(transport.state.tokens).toBeNull();
});

it("explains backend reasons instead of a password error", async () => {
  transport.api.mockRejectedValue(
    new ApiError("Invalid credentials", "auth", 409, "ACCOUNT_EXISTS_LOGIN_REQUIRED"),
  );
  await expect(socialSignIn("google", { idToken: "t" })).rejects.toThrow(
    "ادخل بالإيميل وكلمة المرور الأول",
  );
  transport.api.mockRejectedValue(new ApiError("Not found", "unknown", 404, null));
  await expect(socialSignIn("apple", { identityToken: "a", nonce: "n" })).rejects.toThrow(
    "لسه مش متاح",
  );
});

it("finishes Google/Apple sign-up with the phone then the rider step", async () => {
  transport.api.mockImplementation(async (path: string) => {
    if (path === "/auth/oauth/google")
      return {
        user: { role: "customer", name: "أحمد" },
        accessToken: "base",
        needsRiderRegistration: true,
      };
    if (path === "/auth/me") return { id: "c1" };
    if (path === "/zones") return [{ code: "cairo", name: "القاهرة", active: true }];
    if (path === "/rider/register")
      return {
        user: { id: "rider-1", role: "rider" },
        tokens: { accessToken: "rider-token", refreshToken: "rider-refresh" },
      };
    throw new Error(`Unexpected call: ${path}`);
  });
  await socialSignIn("google", { idToken: "t" });
  const session = await completeSocialRiderRegistration({
    fullName: "أحمد",
    phone: "٠١٠١٢٣٤٥٦٧٨",
    nationalId: "29901010123456",
    city: "القاهرة",
    vehicle: "دراجة",
  });
  const paths = transport.api.mock.calls.map((c) => c[0]);
  expect(paths).toEqual(["/auth/oauth/google", "/auth/me", "/zones", "/rider/register"]);
  expect(transport.api.mock.calls[1]?.[1]).toMatchObject({
    method: "PATCH",
    body: JSON.stringify({ phone: "01012345678" }),
  });
  expect(session.token).toBe("rider-token");
  expect(getSocialRegistration()).toBeNull();
});

it("does not run the rider step without a pending Google/Apple session", async () => {
  await expect(
    completeSocialRiderRegistration({
      fullName: "x",
      phone: "01012345678",
      nationalId: "1",
      city: "c",
      vehicle: "دراجة",
    }),
  ).rejects.toThrow("انتهت جلسة");
  expect(transport.api).not.toHaveBeenCalled();
});
