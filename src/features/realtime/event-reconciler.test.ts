import { beforeEach, describe, expect, it } from "vitest";
import { markLocalChange, reconcileEvent, resetReconciler } from "./event-reconciler";

const evt = (type: string, payload: Record<string, unknown>) => ({ type, payload });

describe("realtime event reconciler", () => {
  beforeEach(() => resetReconciler());

  it("normalizes customer-app event names", () => {
    const out = reconcileEvent(evt("order.offered", { orderId: "o1", status: "offered" }));
    expect(out?.name).toBe("order.offered");
    expect(out?.orderId).toBe("o1");
  });

  it("drops duplicate frames", () => {
    const frame = evt("order.updated", {
      eventId: "e1",
      order: { id: "o1", status: "picked_up", version: 3 },
    });
    expect(reconcileEvent(frame)).not.toBeNull();
    expect(reconcileEvent(frame)).toBeNull();
  });

  it("drops out-of-order versions", () => {
    reconcileEvent(evt("order.updated", { order: { id: "o1", status: "on_the_way", version: 5 } }));
    const stale = reconcileEvent(
      evt("order.updated", { order: { id: "o1", status: "picked_up", version: 4 } }),
    );
    expect(stale).toBeNull();
  });

  it("never rolls the status backwards without a version", () => {
    reconcileEvent(evt("order.updated", { orderId: "o1", status: "on_the_way", at: "2026-01-01T10:00:00Z" }));
    const back = reconcileEvent(
      evt("order.updated", { orderId: "o1", status: "arrived_pickup", at: "2026-01-01T10:00:05Z" }),
    );
    expect(back).toBeNull();
  });

  it("keeps terminal orders terminal but allows a cancellation", () => {
    reconcileEvent(evt("order.updated", { orderId: "o1", status: "delivered" }));
    expect(reconcileEvent(evt("order.updated", { orderId: "o1", status: "on_the_way" }))).toBeNull();
  });

  it("routes a cancelled status to the cancelled event", () => {
    const out = reconcileEvent(evt("orders", { orderId: "o2", status: "cancelled" }));
    expect(out?.name).toBe("order.cancelled");
  });

  it("swallows the echo of a locally applied change", () => {
    markLocalChange("o3", "picked_up");
    expect(reconcileEvent(evt("order.updated", { orderId: "o3", status: "picked_up" }))).toBeNull();
    expect(
      reconcileEvent(evt("order.updated", { orderId: "o3", status: "on_the_way" })),
    ).not.toBeNull();
  });

  it("ignores frames without an order id", () => {
    expect(reconcileEvent(evt("ping", {}))).toBeNull();
  });
});
