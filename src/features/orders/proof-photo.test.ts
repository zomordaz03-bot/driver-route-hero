import { beforeEach, expect, it, vi } from "vitest";
const { call, values } = vi.hoisted(() => ({ call: vi.fn(), values: new Map<string, unknown>() }));
vi.mock("@/data/api/http", () => ({ api: call, newIdempotencyKey: () => "proof-key" }));
vi.mock("@/features/demo/demo-account", () => ({ isDemoMode: () => false }));
vi.mock("@/lib/storage", () => ({ localStore: {
  get: (key: string) => values.get(key) ?? null,
  set: (key: string, value: unknown) => values.set(key, value),
  remove: (key: string) => values.delete(key),
} }));
import { clearOrderProofs, getProof, uploadOrderProof } from "./proof-photo";
beforeEach(() => {
  values.clear(); clearOrderProofs(); call.mockReset();
  vi.stubGlobal("FileReader", class {
    result = "data:image/jpeg;base64,cHJvb2Y=";
    onload?: () => void;
    readAsDataURL() { this.onload?.(); }
  });
});
it("does not persist image bytes and removes the pending image after confirmed upload", async () => {
  call.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ photoId: "ph_1" });
  const blob = new Blob(["proof"], { type: "image/jpeg" });
  expect(await uploadOrderProof({ orderId: "o1", kind: "delivery", blob, lat: 31, lng: 32 })).toBe(false);
  expect(getProof("o1", "delivery")?.dataUrl).toContain("data:");
  expect(JSON.stringify([...values.values()])).not.toContain("data:");
  expect(await uploadOrderProof({ orderId: "o1", kind: "delivery", blob })).toBe(true);
  expect(getProof("o1", "delivery")).toMatchObject({ uploaded: true, photoId: "ph_1", dataUrl: "" });
  const first = call.mock.calls[0]?.[1];
  const second = call.mock.calls[1]?.[1];
  expect(second?.idempotencyKey).toBe(first?.idempotencyKey);
  expect(second?.body.get("capturedAt")).toBe(first?.body.get("capturedAt"));
  expect(second?.body.get("lat")).toBe("31");
  clearOrderProofs();
  expect(getProof("o1", "delivery")).toBeNull();
});
it("does not report a successful proof without a server-issued photo id", async () => {
  call.mockResolvedValue({});
  expect(await uploadOrderProof({ orderId: "o1", kind: "pickup", blob: new Blob(["proof"], { type: "image/jpeg" }) })).toBe(false);
});
it("rejects non-images and captures larger than the 2MB upload contract", async () => {
  await expect(uploadOrderProof({ orderId: "o1", kind: "pickup", blob: new Blob(["html"], { type: "text/html" }) })).rejects.toThrow();
  await expect(uploadOrderProof({ orderId: "o1", kind: "pickup", blob: new Blob([new Uint8Array(2 * 1024 * 1024 + 1)], { type: "image/jpeg" }) })).rejects.toThrow();
  expect(call).not.toHaveBeenCalled();
});