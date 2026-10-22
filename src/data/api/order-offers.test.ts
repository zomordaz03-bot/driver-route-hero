import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./http";

const transport = vi.hoisted(() => ({
  calls: [] as [string, Record<string, unknown> | undefined][],
  response: undefined as unknown,
  error: undefined as unknown,
  profile: { id: "driver", documentsVerified: true } as { id: string; documentsVerified?: boolean },
}));
vi.mock("./http", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./http")>();
  return { ...actual, api: async (path: string, options?: Record<string, unknown>) => {
    transport.calls.push([path, options]);
    if (path === "/rider/me") return transport.profile;
    if (transport.error) throw transport.error;
    return transport.response;
  } };
});
import { ahoDataSource } from "./aho-data-source";

describe("real customer offers contract", () => {
  beforeEach(() => { transport.calls = []; transport.response = undefined; transport.error = undefined; transport.profile = { id: "driver", documentsVerified: true }; });

  it("reads an available customer order from the canonical array response", async () => {
    transport.response = [{ _id: "customer-order-690f5a", riderStatus: "offered" }];
    expect((await ahoDataSource.orders.listAvailable()).items[0]?.id).toBe("customer-order-690f5a");
    expect(transport.calls).toHaveLength(2);
  });
  it("reads the orders response without falling back to an unrelated feed", async () => {
    transport.response = { orders: [{ _id: "customer-order-690f5a", riderStatus: "pending" }], hasMore: true };
    const page = await ahoDataSource.orders.listAvailable();
    expect(page.items[0]?.status).toBe("pending");
    expect(page.nextCursor).toBe(8);
    expect(transport.calls).toHaveLength(2);
  });
  it("accepts through the single-owner endpoint with an idempotency key", async () => {
    transport.response = { _id: "customer-order-690f5a", riderStatus: "accepted" };
    expect((await ahoDataSource.orders.accept("customer-order-690f5a")).status).toBe("accepted");
    expect(transport.calls).toEqual([["/rider/me", undefined], ["/rider/orders/customer-order-690f5a/accept", expect.objectContaining({ method: "POST", idempotencyKey: expect.any(String) })]]);
  });
  it("does not bypass server assignment after a competing driver wins", async () => {
    transport.error = new ApiError("already taken", "validation", 409, "ORDER_TAKEN");
    let failure: unknown;
    try { await ahoDataSource.orders.accept("customer-order-690f5a"); } catch (error) { failure = error; }
    expect(failure).toMatchObject({ serverCode: "ORDER_TAKEN" });
    expect(transport.calls).toHaveLength(2);
  });
  it("does not fall back to a generic status patch when atomic acceptance is absent", async () => {
    transport.error = new ApiError("missing", "validation", 404, null);
    let failure: unknown;
    try { await ahoDataSource.orders.accept("customer-order-690f5a"); } catch (error) { failure = error; }
    expect(failure).toMatchObject({ code: "validation" });
    expect(transport.calls).toHaveLength(2);
  });
  it("declines only this driver's offer, never cancels the customer order", async () => {
    transport.response = {};
    await ahoDataSource.orders.reject("customer-order-690f5a");
    expect(transport.calls).toEqual([["/rider/orders/customer-order-690f5a/reject", expect.objectContaining({ method: "POST", body: JSON.stringify({ reason: "other" }) })]]);
    expect(transport.calls).toHaveLength(1);
  });
  it("does not request available orders before admin activation", async () => {
    transport.profile = { id: "pending", documentsVerified: false };
    expect(await ahoDataSource.orders.listAvailable()).toEqual({ items: [], nextCursor: null });
    expect(transport.calls).toEqual([["/rider/me", undefined]]);
  });
  it("does not send an acceptance request before admin activation", async () => {
    transport.profile = { id: "pending" };
    await expect(ahoDataSource.orders.accept("any-order")).rejects.toMatchObject({ code: "auth" });
    expect(transport.calls).toEqual([["/rider/me", undefined]]);
  });
  it("does not activate availability before admin approval", async () => {
    transport.profile = { id: "pending", documentsVerified: false };
    await expect(ahoDataSource.driver.setAvailability("online")).rejects.toMatchObject({ code: "auth" });
    expect(transport.calls).toEqual([["/rider/me", undefined]]);
  });
  it("does not report a successful server decline when the endpoint is absent", async () => {
    transport.error = new ApiError("missing", "validation", 404, null);
    let failure: unknown;
    try { await ahoDataSource.orders.reject("customer-order-690f5a"); } catch (error) { failure = error; }
    expect(failure).toMatchObject({ code: "validation" });
  });
});