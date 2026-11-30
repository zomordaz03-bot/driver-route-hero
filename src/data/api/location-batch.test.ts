import { beforeEach, expect, it, vi } from "vitest";
const { call } = vi.hoisted(() => ({ call: vi.fn() }));
vi.mock("./http", () => ({ api: call, isMissingEndpoint: () => false, newIdempotencyKey: vi.fn(), setReauthToken: vi.fn() }));
import { sendLocationBatch } from "./rider-api";
beforeEach(() => { call.mockReset(); });
it("reuses one batch key across retries and distinguishes changed points", async () => {
  const points = [{ lat: 31.1, lng: 31.2, orderId: "o1" }];
  call.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({});
  expect(await sendLocationBatch(points)).toBe(false);
  expect(await sendLocationBatch(points)).toBe(true);
  await sendLocationBatch([{ ...points[0], lat: 32, lng: 31.2 }]);
  const keys = call.mock.calls.map((args) => args[1]?.idempotencyKey);
  expect(keys[0]).toMatch(/^loc-batch-/);
  expect(keys[0]).toBe(keys[1]);
  expect(keys[2]).not.toBe(keys[0]);
});