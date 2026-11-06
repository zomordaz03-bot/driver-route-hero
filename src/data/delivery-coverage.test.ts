import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { applyDeliveryCoverage, getDeliveryCoverage, orderIsDeliverable, pointIsDeliverable, COVERAGE_FRESH_MS } from "./delivery-coverage";
const boundary = { type: "Polygon", coordinates: [[[31,31],[32,31],[32,32],[31,32],[31,31]]] };
const point = { lat: 31.5, lng: 31.5 };
const hub = (nameAr: string, open: boolean | undefined = true) => ({ code: "actual-server-id", nameAr, deliveryEnabled: open, zones: [{ code: "actual-zone-id", nameAr, deliveryEnabled: open, geometry: boundary }] });
beforeEach(() => { const values = new Map<string,string>(); vi.stubGlobal("window", { localStorage: { getItem: (k:string) => values.get(k) ?? null, setItem: (k:string,v:string) => values.set(k,v), removeItem: (k:string) => values.delete(k) } }); vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
describe("dashboard-authorized delivery", () => {
  it.each(["الجمالية", "المنزلة"])("opens %s only with explicit dashboard permission", name => { applyDeliveryCoverage([hub(name)]); expect(pointIsDeliverable(point)).toBe(true); expect(getDeliveryCoverage()[0]).toMatchObject({ code: "actual-zone-id", hubCode: "actual-server-id", open: true }); });
  it("keeps Mansoura red even if dashboard marks it open", () => { applyDeliveryCoverage([hub("المنصورة")]); expect(getDeliveryCoverage()[0]?.open).toBe(false); expect(pointIsDeliverable(point)).toBe(false); });
  it("immediately closes Gamaliya when dashboard disables it", () => { applyDeliveryCoverage([hub("الجمالية")]); expect(pointIsDeliverable(point)).toBe(true); applyDeliveryCoverage([hub("الجمالية", false)]); expect(pointIsDeliverable(point)).toBe(false); });
  it("blocks missing permissions and missing geometry", () => { applyDeliveryCoverage([{ ...hub("الجمالية"), deliveryEnabled: undefined }]); expect(pointIsDeliverable(point)).toBe(false); applyDeliveryCoverage([{ ...hub("الجمالية"), zones: ["الجمالية"] }]); expect(pointIsDeliverable(point)).toBe(false); });
  it("blocks all areas outside supplied boundaries", () => { applyDeliveryCoverage([hub("المنزلة")]); expect(pointIsDeliverable({ lat:30.0444, lng:31.2357 })).toBe(false); });
  it("requires both pickup and drop-off inside open areas", () => { applyDeliveryCoverage([hub("المنزلة")]); expect(orderIsDeliverable({ store: { location:point } as never, customer: { location:point } as never })).toBe(true); expect(orderIsDeliverable({ store: { location:point } as never, customer: { location:{lat:30,lng:30} } as never })).toBe(false); });
  it("does not authorize using stale dashboard permissions", () => { applyDeliveryCoverage([hub("الجمالية")]); vi.advanceTimersByTime(COVERAGE_FRESH_MS); expect(pointIsDeliverable(point)).toBe(false); });
});