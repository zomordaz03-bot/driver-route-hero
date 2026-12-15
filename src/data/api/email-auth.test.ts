import { beforeEach, expect, it, vi } from "vitest";

const transport = vi.hoisted(() => ({ api: vi.fn(), setTokens: vi.fn() }));
vi.mock("./http", async (original) => ({ ...await original<typeof import("./http")>(), api: transport.api, setTokens: transport.setTokens }));
import { ahoDataSource } from "./aho-data-source";

beforeEach(() => { vi.clearAllMocks(); });

it("logs the real review account in using normalized email and mobile bearer tokens", async () => {
  transport.api.mockResolvedValue({ user: { id: "review-driver", role: "rider" }, tokens: { accessToken: "live-access", refreshToken: "live-refresh" } });
  const session = await ahoDataSource.auth.login({ identifier: " Driver-Review@aho-eg.com ", password: "test-only-password" });
  expect(transport.api).toHaveBeenCalledWith("/auth/login", expect.objectContaining({ body: JSON.stringify({ email: "driver-review@aho-eg.com", password: "test-only-password", client: "mobile" }) }));
  expect(session.token).toBe("live-access");
  expect(transport.setTokens).toHaveBeenCalledWith(expect.objectContaining({ accessToken: "live-access", refreshToken: "live-refresh" }));
});

it("logs in with an Egyptian mobile number in any common format", async () => {
  transport.api.mockResolvedValue({ user: { id: "phone-driver", role: "rider" }, tokens: { accessToken: "phone-access" } });
  await ahoDataSource.auth.login({ identifier: "+20 101 234 5678", password: "test-only-password" });
  expect(transport.api).toHaveBeenCalledWith("/auth/login", expect.objectContaining({ body: JSON.stringify({ phone: "01012345678", password: "test-only-password", client: "mobile" }) }));
});

it("rejects an identifier that is neither an email nor an Egyptian mobile", async () => {
  await expect(ahoDataSource.auth.login({ identifier: "12345", password: "test-only-password" })).rejects.toThrow();
  expect(transport.api).not.toHaveBeenCalled();
});

it("replaces base customer tokens with the upgraded rider tokens", async () => {
  transport.api.mockImplementation(async (path: string) => {
    if (path === "/auth/register") return { tokens: { accessToken: "customer-token" } };
    if (path === "/zones") return [{ code: "cairo", name: "القاهرة", active: true }];
    if (path === "/rider/register") return { user: { id: "new-rider", role: "rider" }, tokens: { accessToken: "rider-token", refreshToken: "rider-refresh" } };
    throw new Error(`Unexpected call: ${path}`);
  });
  const session = await ahoDataSource.auth.register({ code: "012345", fullName: "سائق", email: " Driver@Mail.com ", phone: "01012345678", password: "test-password", city: "القاهرة", nationalId: "29901010123456", vehicle: "دراجة" });
  expect(JSON.parse(transport.api.mock.calls[0]?.[1].body)).toMatchObject({ email: "driver@mail.com", code: "012345", client: "mobile" });
  expect(session.token).toBe("rider-token");
  expect(transport.setTokens).toHaveBeenLastCalledWith(expect.objectContaining({ accessToken: "rider-token", refreshToken: "rider-refresh" }));
});
it("never upgrades a rider on a rejected or malformed code", async () => {
  const input = { fullName: "Test", email: "test@example.com", phone: "01012345678", password: "test-only-password", city: "Cairo", nationalId: "test", vehicle: "bike" };
  await expect(ahoDataSource.auth.register({ ...input, code: "123" })).rejects.toThrow();
  expect(transport.api).not.toHaveBeenCalled();
  transport.api.mockRejectedValueOnce(new Error("OTP_INVALID"));
  await expect(ahoDataSource.auth.register({ ...input, code: "012345" })).rejects.toThrow("OTP_INVALID");
  expect(transport.api).toHaveBeenCalledTimes(1);
  expect(transport.setTokens).not.toHaveBeenCalled();
});
