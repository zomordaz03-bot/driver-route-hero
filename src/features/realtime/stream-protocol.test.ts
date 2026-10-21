import { describe, expect, it } from "vitest";
import { isOrderPoolSignal, parseChunk } from "./stream-protocol";

describe("customer order stream", () => {
  it("refreshes driver offers on id-less snapshot changes", () => {
    expect(isOrderPoolSignal({ type: "orders", payload: { at: 123 } })).toBe(true);
    expect(isOrderPoolSignal({ type: "order.accepted", payload: { orderId: "customer-order" } })).toBe(true);
    expect(isOrderPoolSignal({ type: "ping", payload: {} })).toBe(false);
  });
  it("reads split CRLF frames without losing new offers", () => {
    const first = parseChunk('event: order.offered\r\ndata: {"orderId":"customer-order"}\r\n');
    expect(first.events).toHaveLength(0);
    const next = parseChunk(first.rest + '\r\n');
    expect(next.events).toEqual([{ type: "order.offered", payload: { orderId: "customer-order" } }]);
    expect(next.rest).toBe("");
  });
});