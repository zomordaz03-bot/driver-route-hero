import { beforeEach, expect, it, vi } from "vitest";
const { call, values } = vi.hoisted(() => ({ call: vi.fn(), values: new Map<string, unknown>() }));
vi.mock("./http", async (original) => ({ ...await original<typeof import("./http")>(), api: call }));
vi.mock("@/lib/storage", () => ({ localStore: {
  get: (key: string) => values.get(key) ?? null,
  set: (key: string, value: unknown) => values.set(key, value),
  remove: (key: string) => values.delete(key),
}, secureStorage: { getToken: () => null } }));
import { ahoDataSource } from "./aho-data-source";
beforeEach(() => { call.mockReset(); values.clear(); });
it("does not report cash delivery success when settlement fails, and retries only settlement", async () => {
  const delivered = { _id: "cash-order", riderStatus: "delivered", paymentMethod: "cash" };
  call.mockResolvedValueOnce(delivered).mockRejectedValueOnce(new Error("offline"));
  await expect(ahoDataSource.orders.setStatus("cash-order", "delivered")).rejects.toMatchObject({ code: "validation" });
  expect(values.get("driver.availability")).toBeUndefined();
  call.mockResolvedValueOnce({}).mockResolvedValueOnce(delivered);
  expect((await ahoDataSource.orders.setStatus("cash-order", "delivered")).status).toBe("delivered");
  expect(call.mock.calls.map((args) => args[0])).toEqual([
    "/rider/orders/cash-order/status", "/rider/orders/cash-order/cash-collected",
    "/rider/orders/cash-order/cash-collected", "/rider/orders/cash-order",
  ]);
});