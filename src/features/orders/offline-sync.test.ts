import { beforeEach, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("@/data/api/http", () => ({ api: calls.api, newIdempotencyKey: () => "key-1" }));
vi.mock("@/features/demo/demo-account", () => ({ isDemoMode: () => false }));
const memory = vi.hoisted(() => new Map<string, unknown>());
vi.mock("@/lib/storage", () => ({ localStore: {
  get: (k: string) => memory.get(k) ?? null,
  set: (k: string, v: unknown) => void memory.set(k, v),
  remove: (k: string) => void memory.delete(k),
} }));

import { hasPendingSync, syncPending } from "./offline-sync";
import { clearOrderProofs, getProof, uploadOrderProof } from "./proof-photo";
import { confirmCashCollection, pendingCashOrders } from "./cash-confirmation";

const capturedAt = new Date().toISOString();
const photo = () => new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" });

beforeEach(() => {
  memory.clear(); clearOrderProofs(); calls.api.mockReset();
  vi.stubGlobal("FileReader", class {
    result = "data:image/jpeg;base64,cHJvb2Y=";
    onload?: () => void;
    readAsDataURL() { this.onload?.(); }
  });
});

it("re-sends a queued proof with its original time, position and key once the network answers", async () => {
  calls.api.mockRejectedValueOnce(new Error("offline"));
  const first = await uploadOrderProof({ orderId: "o1", kind: "delivery", blob: photo(), capturedAt, lat: 31.18, lng: 31.86, accuracy: 9, captureSource: "live_camera" });
  expect(first).toBe(false);
  expect(hasPendingSync()).toBe(true);

  calls.api.mockResolvedValueOnce({ photoId: "ph_1" });
  const result = await syncPending();
  expect(result.proofs).toBe(1);
  const [, init] = calls.api.mock.calls[1] as [string, { body: FormData; idempotencyKey: string }];
  const [, firstInit] = calls.api.mock.calls[0] as [string, { body: FormData; idempotencyKey: string }];
  expect(init.idempotencyKey).toBe(firstInit.idempotencyKey);
  expect(init.body.get("capturedAt")).toBe(capturedAt);
  expect(init.body.get("lat")).toBe("31.18");
  expect(getProof("o1", "delivery")).toMatchObject({ uploaded: true, photoId: "ph_1", dataUrl: "" });
  expect(hasPendingSync()).toBe(false);
});

it("keeps the proof queued while the network still fails", async () => {
  calls.api.mockRejectedValue(new Error("offline"));
  await uploadOrderProof({ orderId: "o2", kind: "pickup", blob: photo(), capturedAt, lat: 31, lng: 31, accuracy: 5, captureSource: "live_camera" });
  expect((await syncPending()).proofs).toBe(0);
  expect(getProof("o2", "pickup")?.uploaded).toBe(false);
});

it("retries only the cash confirmation, with the same key, and clears it once accepted", async () => {
  calls.api.mockRejectedValueOnce(new Error("offline"));
  await expect(confirmCashCollection("o3")).rejects.toThrow();
  expect(pendingCashOrders()).toEqual(["o3"]);

  calls.api.mockResolvedValueOnce({});
  expect((await syncPending()).cash).toEqual(["o3"]);
  expect(calls.api).toHaveBeenLastCalledWith("/rider/orders/o3/cash-collected", { method: "POST", idempotencyKey: "cash-o3" });
  expect(pendingCashOrders()).toEqual([]);
});
