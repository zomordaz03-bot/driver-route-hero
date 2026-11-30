import { beforeEach, expect, it, vi } from "vitest";
const { call, values } = vi.hoisted(() => ({ call: vi.fn(), values: new Map<string, unknown>() }));
vi.mock("@/data/api/http", () => ({ api: call }));
vi.mock("@/lib/storage", () => ({ localStore: {
  get: (key: string) => values.get(key) ?? null,
  set: (key: string, value: unknown) => values.set(key, value),
} }));
import { confirmCashCollection, pendingCashConfirmation } from "./cash-confirmation";
beforeEach(() => { values.clear(); call.mockReset(); });
it("rejects a failed cash confirmation and retains it for retry", async () => {
  call.mockRejectedValueOnce(new Error("offline"));
  await expect(confirmCashCollection("cash-order")).rejects.toMatchObject({ code: "validation" });
  expect(pendingCashConfirmation("cash-order")).toBe(true);
  call.mockResolvedValueOnce({});
  await confirmCashCollection("cash-order");
  expect(pendingCashConfirmation("cash-order")).toBe(false);
  expect(call.mock.calls.map((args) => args[1]?.idempotencyKey)).toEqual(["cash-cash-order", "cash-cash-order"]);
});