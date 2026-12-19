import { beforeEach, expect, it, vi } from "vitest";
const { call, values } = vi.hoisted(() => ({ call: vi.fn(), values: new Map<string, unknown>() }));
vi.mock("@/data/api/http", () => ({ api: call, newIdempotencyKey: () => "proof-key" }));
vi.mock("@/features/demo/demo-account", () => ({ isDemoMode: () => false }));
vi.mock("@/lib/storage", () => ({ localStore: {
  get: (key: string) => values.get(key) ?? null,
  set: (key: string, value: unknown) => values.set(key, value),
  remove: (key: string) => values.delete(key),
} }));
import { clearOrderProofs, flushPendingProofs, getProof, retryPendingProof, uploadOrderProof } from "./proof-photo";
const capture = { capturedAt: "2026-12-02T06:30:00Z", lat: 31, lng: 32, accuracy: 10, captureSource: "live_camera" as const };
beforeEach(() => {
  values.clear(); clearOrderProofs(); call.mockReset();
  vi.stubGlobal("FileReader", class {
    result = "data:image/jpeg;base64,cHJvb2Y=";
    onload?: () => void;
    readAsDataURL() { this.onload?.(); }
  });
});
it("keeps image bytes out of localStorage and removes the pending image after confirmed upload", async () => {
  call.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ photoId: "ph_1" });
  const blob = new Blob(["proof"], { type: "image/jpeg" });
  expect(await uploadOrderProof({ orderId: "o1", kind: "delivery", blob, ...capture })).toBe(false);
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
  expect(await uploadOrderProof({ orderId: "o1", kind: "pickup", blob: new Blob(["proof"], { type: "image/jpeg" }), ...capture })).toBe(false);
});
it("rejects non-images and captures larger than the 2MB upload contract", async () => {
  await expect(uploadOrderProof({ orderId: "o1", kind: "pickup", blob: new Blob(["html"], { type: "text/html" }) })).rejects.toThrow();
  await expect(uploadOrderProof({ orderId: "o1", kind: "pickup", blob: new Blob([new Uint8Array(2 * 1024 * 1024 + 1)], { type: "image/jpeg" }) })).rejects.toThrow();
  expect(call).not.toHaveBeenCalled();
});
it("sends live capture time and fresh GPS without using upload time", async () => {
  call.mockResolvedValue({ photoId: "ph_live" });
  await uploadOrderProof({ orderId: "live", kind: "delivery", blob: new Blob(["proof"], { type: "image/jpeg" }), ...capture });
  const form = call.mock.calls[0]?.[1]?.body;
  expect(form?.get("capturedAt")).toBe("2026-12-02T06:30:00Z");
  expect(form?.get("captureSource")).toBe("live_camera");
  expect(form?.get("accuracy")).toBe("10");
});
it("rejects new proof lacking live capture metadata", async () => {
  await expect(uploadOrderProof({ orderId: "unknown", kind: "delivery", blob: new Blob(["proof"], { type: "image/jpeg" }) })).rejects.toThrow();
  expect(call).not.toHaveBeenCalled();
});
it("retries queued live proof with its original GPS, capture time and stable key", async () => {
  const blob = new Blob(["proof"], { type: "image/jpeg" });
  call.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ photoId: "ph_retry" });
  await uploadOrderProof({ orderId: "retry", kind: "pickup", blob, ...capture });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ blob: async () => blob }));
  await flushPendingProofs();
  const first = call.mock.calls[0]?.[1];
  const second = call.mock.calls[1]?.[1];
  expect(call).toHaveBeenCalledTimes(2);
  expect(second?.idempotencyKey).toBe(first?.idempotencyKey);
  expect(second?.body.get("capturedAt")).toBe("2026-12-02T06:30:00Z");
  expect(second?.body.get("lat")).toBe("31");
  expect(second?.body.get("lng")).toBe("32");
  expect(second?.body.get("accuracy")).toBe("10");
  expect(second?.body.get("captureSource")).toBe("live_camera");
  expect(getProof("retry", "pickup")).toMatchObject({ uploaded: true, photoId: "ph_retry", dataUrl: "" });
  expect(JSON.stringify([...values.values()])).not.toContain("data:");
  vi.unstubAllGlobals();
});
it("manual retry re-sends the kept photo without a new capture", async () => {
  const blob = new Blob(["proof"], { type: "image/jpeg" });
  call.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ photoId: "ph_manual" });
  await uploadOrderProof({ orderId: "m", kind: "delivery", blob, ...capture });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ blob: async () => blob }));
  expect(await retryPendingProof("m", "delivery")).toBe(true);
  expect(call.mock.calls[1]?.[1]?.body.get("capturedAt")).toBe(capture.capturedAt);
  expect(getProof("m", "delivery")).toMatchObject({ uploaded: true, photoId: "ph_manual" });
  vi.unstubAllGlobals();
});

