import { beforeEach, expect, it, vi } from "vitest";

const { call, vault, values } = vi.hoisted(() => ({ call: vi.fn(), vault: new Map<string, unknown>(), values: new Map<string, unknown>() }));
vi.mock("@/data/api/http", () => ({ api: call, newIdempotencyKey: () => `key-${call.mock.calls.length}` }));
vi.mock("@/features/demo/demo-account", () => ({ isDemoMode: () => false }));
vi.mock("@/lib/storage", () => ({ localStore: {
  get: (key: string) => values.get(key) ?? null,
  set: (key: string, value: unknown) => void values.set(key, value),
  remove: (key: string) => void values.delete(key),
} }));
vi.mock("./proof-vault", () => ({ proofVault: {
  save: async (key: string, record: unknown) => void vault.set(key, structuredClone(record)),
  remove: async (key: string) => void vault.delete(key),
  clear: async () => vault.clear(),
  all: async () => [...vault.values()],
} }));

const capturedAt = new Date().toISOString();
const capture = { capturedAt, lat: 31.18, lng: 31.86, accuracy: 9, captureSource: "live_camera" as const };
const blob = new Blob(["proof"], { type: "image/jpeg" });

beforeEach(() => {
  vault.clear(); values.clear(); call.mockReset(); vi.resetModules();
  vi.stubGlobal("FileReader", class {
    result = "data:image/jpeg;base64,cHJvb2Y=";
    onload?: () => void;
    readAsDataURL() { this.onload?.(); }
  });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ blob: async () => blob }));
});

it("uploads a photo taken before the app was closed, with its original time, position and key", async () => {
  const before = await import("./proof-photo");
  call.mockRejectedValueOnce(new Error("offline"));
  expect(await before.uploadOrderProof({ orderId: "o1", kind: "delivery", blob, ...capture })).toBe(false);
  expect(vault.size).toBe(1);

  vi.resetModules(); // the app was closed and opened again
  const after = await import("./proof-photo");
  expect(after.pendingProofs()).toEqual([]);
  expect(await after.restorePendingProofs()).toBe(1);

  call.mockResolvedValueOnce({ photoId: "ph_restart" });
  expect(await after.flushPendingProofs()).toBe(1);
  const first = call.mock.calls[0]?.[1];
  const second = call.mock.calls[1]?.[1];
  expect(second?.idempotencyKey).toBe(first?.idempotencyKey);
  expect(second?.body.get("capturedAt")).toBe(capturedAt);
  expect(second?.body.get("lat")).toBe("31.18");
  expect(after.getProof("o1", "delivery")).toMatchObject({ uploaded: true, photoId: "ph_restart", dataUrl: "" });
  expect(vault.size).toBe(0);
});

it("drops a saved photo older than two days instead of sending it", async () => {
  const { restorePendingProofs, pendingProofs } = await import("./proof-photo");
  vault.set("old:pickup", { orderId: "old", kind: "pickup", dataUrl: "data:image/jpeg;base64,cHJvb2Y=", at: new Date(Date.now() - 49 * 3600_000).toISOString(), uploaded: false });
  expect(await restorePendingProofs()).toBe(0);
  expect(pendingProofs()).toEqual([]);
  expect(vault.size).toBe(0);
});

it("wipes saved photos from the phone on logout", async () => {
  const { uploadOrderProof, clearOrderProofs } = await import("./proof-photo");
  call.mockRejectedValueOnce(new Error("offline"));
  await uploadOrderProof({ orderId: "o2", kind: "pickup", blob, ...capture });
  expect(vault.size).toBe(1);
  clearOrderProofs();
  expect(vault.size).toBe(0);
});
