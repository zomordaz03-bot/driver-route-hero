import { expect, it } from "vitest";
import { NO_LIQUIDITY_REASON, pickingComplete, requiredPurchaseCash } from "./purchase-policy";
import { mapPurchaseFunding, mapShiftFinance } from "@/features/wallet/shift-finance";
import { validLiveCapture } from "./live-proof-capture";

it("shows only the confirmed kiosk or mart purchase amount, not customer total or delivery", () => {
  expect(requiredPurchaseCash({ storeKind: "kiosk", purchaseFunding: { requiredAmount: 100, operationsAdvanced: 0, personalPaid: 0 } })).toBe(100);
  expect(requiredPurchaseCash({ storeKind: "mart", purchaseFunding: { requiredAmount: 80, operationsAdvanced: 0, personalPaid: 0 } })).toBe(80);
  expect(requiredPurchaseCash({ storeKind: "kiosk" })).toBeNull();
  expect(requiredPurchaseCash({ storeKind: "mart" })).toBeNull();
  expect(requiredPurchaseCash({ storeKind: "standard", purchaseFunding: { requiredAmount: 80, operationsAdvanced: 0, personalPaid: 0 } })).toBeNull();
});
it("uses a dedicated no-liquidity decline reason", () => { expect(NO_LIQUIDITY_REASON).toBe("insufficient_purchase_funds"); });
it("requires every Mart item to be picked", () => {
  const items = [{ id: "milk", name: "Milk", qty: 2, price: 30 }, { id: "water", name: "Water", qty: 1, price: 10 }];
  expect(pickingComplete(items, new Set(["milk"]))).toBe(false);
  expect(pickingComplete(items, new Set(["milk", "water"]))).toBe(true);
  expect(pickingComplete([], new Set())).toBe(false);
});
it("maps confirmed operations funding from piasters without crediting it as personal money", () => {
  expect(mapPurchaseFunding({ requiredAmount: 10000, operationsAdvanced: 10000, personalPaid: 0 })).toEqual({ requiredAmount: 100, operationsAdvanced: 100, personalPaid: 0 });
  expect(mapPurchaseFunding({ requiredAmount: 10000 })).toBeUndefined();
});
it("preserves server COD settlement where personal purchase is already recovered", () => {
  expect(mapShiftFinance({ shiftId: "s1", kioskOrderCount: 1, martOrderCount: 0, personalPurchases: 10000, operationsAdvances: 0, cashCollected: 11000, companyDue: 1000, riderReimbursement: 0 })).toMatchObject({ personalPurchases: 100, companyDue: 10, riderReimbursement: 0 });
});
it("shows only personal purchase reimbursement for prepaid orders", () => {
  expect(mapShiftFinance({ shiftId: "s2", kioskOrderCount: 2, martOrderCount: 0, personalPurchases: 10000, operationsAdvances: 10000, cashCollected: 0, companyDue: 0, riderReimbursement: 10000 })).toMatchObject({ operationsAdvances: 100, riderReimbursement: 100 });
});
it("does not invent shift totals for missing or partial server data", () => {
  expect(mapShiftFinance(undefined)).toBeUndefined();
  expect(mapShiftFinance({ shiftId: "s1", personalPurchases: 10000 })).toBeUndefined();
});
it("requires live-camera capture, timestamp and valid GPS for proof", () => {
  const metadata = { captureSource: "live_camera" as const, capturedAt: "2026-12-02T06:30:00Z", lat: 31.1, lng: 31.2, accuracy: 10 };
  expect(validLiveCapture(metadata)).toBe(true);
  expect(validLiveCapture({ ...metadata, lat: 91 })).toBe(false);
  expect(validLiveCapture({ ...metadata, capturedAt: "invalid" })).toBe(false);
});
