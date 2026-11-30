import { beforeEach, expect, it, vi } from "vitest";
const { call, native, info } = vi.hoisted(() => ({ call: vi.fn(), native: vi.fn(), info: vi.fn() }));
vi.mock("@/data/api/http", () => ({ api: call }));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: native } }));
vi.mock("@capacitor/app", () => ({ App: { getInfo: info } }));
import { registerDeviceToken } from "./fcm";
beforeEach(() => {
  call.mockReset(); info.mockReset(); native.mockReset();
  vi.stubGlobal("localStorage", { getItem: () => "local-device", setItem: vi.fn() });
});
it("registers the actual native version rather than the old fixed 1.0.0", async () => {
  native.mockReturnValue(true); info.mockResolvedValue({ version: "1.1.3" });
  call.mockResolvedValue({});
  expect(await registerDeviceToken("test-device-token", "android")).toBe(true);
  expect(JSON.parse(call.mock.calls[0]?.[1]?.body)).toMatchObject({ appVersion: "1.1.3" });
});
it("identifies the website as web instead of inventing a native release", async () => {
  native.mockReturnValue(false); call.mockResolvedValue({});
  await registerDeviceToken("test-device-token", "web");
  expect(JSON.parse(call.mock.calls[0]?.[1]?.body)).toMatchObject({ appVersion: "web" });
  expect(info).not.toHaveBeenCalled();
});