/**
 * توزيع الطلبات على الهابات: تخزين محلي لقرار التوزيع المؤكَّد.
 *
 * عند تأكيد توزيع طلب على هاب، نثبّت السعر المحسوب لحظتها (snapshot) حتى
 * تعرض شاشة تفاصيل الطلب نفس السعر المعتمد بدل إعادة حسابه من جديد.
 */

import { localStore } from "@/lib/storage";
import { priceOrder, zoneNameFromAddress } from "./order-pricing";
import { DAKAHLIA_HUBS, type RegionalHub } from "./dakahlia-zones";
import type { Order } from "./types";

const KEY = "driver.dispatchAssignments";
const EVENT = "driver:dispatch-changed";
const MAX_RECORDS = 60;

export type DispatchAssignment = {
  orderId: string;
  orderCode: string;
  hubId: string;
  hubName: string;
  zoneName: string | null;
  tierCode: string;
  distanceKm: number;
  baseFee: number;
  handoffFee: number;
  /** السعر النهائي المعتمد وقت التوزيع */
  price: number;
  etaMinutes: number | null;
  riderId: string;
  riderName: string;
  riderPhone: string;
  confirmedAt: string;
};

/**
 * لقطة مُخزَّنة: useSyncExternalStore يتطلب نفس المرجع بين التحديثات،
 * وإلا يدخل في حلقة إعادة رسم لا نهائية.
 */
let snapshot: DispatchAssignment[] | null = null;

export function listAssignments(): DispatchAssignment[] {
  if (!snapshot) snapshot = localStore.get<DispatchAssignment[]>(KEY) ?? [];
  return snapshot;
}

export function getAssignment(orderId: string): DispatchAssignment | null {
  return listAssignments().find((a) => a.orderId === orderId) ?? null;
}

function persist(next: DispatchAssignment[]) {
  snapshot = next.slice(0, MAX_RECORDS);
  localStore.set(KEY, snapshot);
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENT));
}

/** الهاب المقترح لطلب معين (من العنوان)، مع كل الهابات كخيارات بديلة */
export function hubOptionsForOrder(order: Order): {
  suggested: RegionalHub | null;
  options: readonly RegionalHub[];
} {
  const zone =
    zoneNameFromAddress(order.store.address) ?? zoneNameFromAddress(order.customer.address);
  const suggested = zone ? (DAKAHLIA_HUBS.find((h) => h.zones.includes(zone)) ?? null) : null;
  return { suggested, options: DAKAHLIA_HUBS };
}

/** تسعير الطلب لهاب محدد — نفس منطق التسعير مع تطبيق رسوم التحويل للهاب المختار */
export function priceForHub(order: Order, hub: RegionalHub) {
  const pricing = priceOrder(order);
  const handoffFee = pricing.outOfRange
    ? 0
    : order.distanceKm > hub.radiusKm[1]
      ? 10
      : 0;
  return {
    ...pricing,
    hub,
    handoffFee,
    total: pricing.outOfRange ? 0 : Math.round((pricing.baseFee + handoffFee) * 2) / 2,
  };
}

/** تأكيد توزيع الطلب على هاب ومندوب مع تثبيت السعر */
export function confirmDispatch(
  order: Order,
  hub: RegionalHub,
  rider: { id: string; fullName: string; phone: string },
): DispatchAssignment {
  const pricing = priceForHub(order, hub);
  const assignment: DispatchAssignment = {
    orderId: order.id,
    orderCode: order.code,
    hubId: hub.id,
    hubName: hub.name,
    zoneName: pricing.zoneName,
    tierCode: pricing.tier.code,
    distanceKm: pricing.distanceKm,
    baseFee: pricing.baseFee,
    handoffFee: pricing.handoffFee,
    price: pricing.total,
    etaMinutes: pricing.etaMinutes,
    riderId: rider.id,
    riderName: rider.fullName,
    riderPhone: rider.phone,
    confirmedAt: new Date().toISOString(),
  };
  persist([assignment, ...listAssignments().filter((a) => a.orderId !== order.id)]);
  return assignment;
}

export function clearAssignment(orderId: string) {
  persist(listAssignments().filter((a) => a.orderId !== orderId));
}

/** الاشتراك في تغيّر قرارات التوزيع (نفس التبويب) */
export function subscribeDispatch(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
