import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./http";

vi.mock("./http", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./http")>();
  return { ...actual, api: vi.fn() };
});
import { api } from "./http";
import { ahoDataSource } from "./aho-data-source";

const call = vi.mocked(api);
describe("real customer offers contract", () => {
  beforeEach(() => call.mockReset());

  it("reads an available customer order from the canonical array response", async () => {
    call.mockResolvedValue([{ _id: "customer-order-690f5a", riderStatus: "offered" }]);
    expect((await ahoDataSource.orders.listAvailable()).items[0]?.id).toBe("customer-order-690f5a");
    expect(call).toHaveBeenCalledTimes(1);
  });
  it("reads the orders response without falling back to an unrelated feed", async () => {
    call.mockResolvedValue({ orders: [{ _id: "customer-order-690f5a", riderStatus: "pending" }], hasMore: true });
    const page = await ahoDataSource.orders.listAvailable();
    expect(page.items[0]?.status).toBe("pending");
    expect(page.nextCursor).toBe(8);
    expect(call).toHaveBeenCalledTimes(1);
  });
  it("accepts through the single-owner endpoint with an idempotency key", async () => {
    call.mockResolvedValue({ _id: "customer-order-690f5a", riderStatus: "accepted" });
    expect((await ahoDataSource.orders.accept("customer-order-690f5a")).status).toBe("accepted");
    expect(call).toHaveBeenCalledWith("/rider/orders/customer-order-690f5a/accept", expect.objectContaining({ method: "POST", idempotencyKey: expect.any(String) }));
  });
  it("does not bypass server assignment after a competing driver wins", async () => {
    call.mockImplementation(async () => { throw new ApiError("already taken", "validation", 409, "ORDER_TAKEN"); });
    let failure: unknown;
    try { await ahoDataSource.orders.accept("customer-order-690f5a"); } catch (error) { failure = error; }
    expect(failure).toMatchObject({ serverCode: "ORDER_TAKEN" });
    expect(call).toHaveBeenCalledTimes(1);
  });
  it("does not fall back to a generic status patch when atomic acceptance is absent", async () => {
    call.mockImplementation(async () => { throw new ApiError("missing", "validation", 404, null); });
    let failure: unknown;
    try { await ahoDataSource.orders.accept("customer-order-690f5a"); } catch (error) { failure = error; }
    expect(failure).toMatchObject({ code: "validation" });
    expect(call).toHaveBeenCalledTimes(1);
  });
  it("declines only this driver's offer, never cancels the customer order", async () => {
    call.mockResolvedValue({});
    await ahoDataSource.orders.reject("customer-order-690f5a");
    expect(call).toHaveBeenCalledWith("/rider/orders/customer-order-690f5a/reject", expect.objectContaining({ method: "POST", body: JSON.stringify({ reason: "other" }) }));
    expect(call).toHaveBeenCalledTimes(1);
  });
  it("does not report a successful server decline when the endpoint is absent", async () => {
    call.mockImplementation(async () => { throw new ApiError("missing", "validation", 404, null); });
    let failure: unknown;
    try { await ahoDataSource.orders.reject("customer-order-690f5a"); } catch (error) { failure = error; }
    expect(failure).toMatchObject({ code: "validation" });
  });
});