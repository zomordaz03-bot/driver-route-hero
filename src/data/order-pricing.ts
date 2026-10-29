/**
 * التسعير التلقائي للطلب حسب الهاب الإقليمي ونطاق المسافة (Zone A/B/C/D).
 *
 * دالة نقية: نفس الطلب ⇒ نفس السعر دائمًا، بدون أي أثر جانبي.
 */

import {
  DAKAHLIA_HUBS,
  HANDOFF_DISTANCE_KM,
  zoneForDistance,
  type DeliveryZoneTier,
  type RegionalHub,
} from "./dakahlia-zones";
import { isFreeDelivery } from "./compensation-mode";
import { meterFare, type MeterFare } from "./meter-tariff";
import { remoteZones, zoneLookup } from "./remote-config";
import type { Order } from "./types";

export type OrderPricing = {
  hub: RegionalHub | null;
  /** المنطقة (المركز) المستخرجة من عنوان الاستلام */
  zoneName: string | null;
  /** كود المنطقة الثابت من /hubs (لو اتزامن) */
  zoneCode: string | null;
  tier: DeliveryZoneTier;
  distanceKm: number;
  /** تفاصيل العداد (فاتحة + كيلومترات) — غير موجودة خارج النطاق */
  meter?: MeterFare;
  /** أجرة العداد */
  baseFee: number;
  /** رسوم إضافية عند تجاوز مسافة الهاب (تحويل للهاب التالي) */
  handoffFee: number;
  /** السعر النهائي المحصَّل من العميل (صفر أثناء عرض التوصيل المجاني) */
  total: number;
  /** السعر قبل خصم عرض الإطلاق (القيمة المدعومة) */
  listTotal: number;
  /** عرض الإطلاق: التوصيل مجاني للعميل */
  freeDelivery: boolean;
  /** الزمن المتوقع للتسليم بالدقائق */
  etaMinutes: number | null;
  /** خارج نطاق الخدمة (أكثر من 25 كم) */
  outOfRange: boolean;
};

const HANDOFF_FEE = 10;

const roundHalf = (n: number) => Math.round(n * 2) / 2;

/** استخراج المركز/المنطقة من نص العنوان — مناطق السيرفر أولًا */
export function zoneNameFromAddress(address: string): string | null {
  for (const zone of remoteZones()) {
    if (address.includes(zone.name)) return zone.name;
  }
  for (const hub of DAKAHLIA_HUBS) {
    for (const zone of hub.zones) {
      if (address.includes(zone)) return zone;
    }
  }
  return null;
}

/** الهاب المسؤول عن الطلب اعتمادًا على عنوان الاستلام */
export function hubForOrder(order: Order): {
  hub: RegionalHub | null;
  zoneName: string | null;
  zoneCode: string | null;
} {
  const zoneName =
    zoneNameFromAddress(order.store.address) ?? zoneNameFromAddress(order.customer.address);
  if (!zoneName) return { hub: null, zoneName: null, zoneCode: null };
  const remote = zoneLookup(zoneName);
  const hub =
    (remote
      ? (DAKAHLIA_HUBS.find((h) => h.id === remote.hubCode) ??
        DAKAHLIA_HUBS.find((h) => h.name === remote.hubName))
      : null) ??
    DAKAHLIA_HUBS.find((h) => h.zones.includes(zoneName)) ??
    null;
  return { hub, zoneName, zoneCode: remote?.zoneCode ?? null };
}


/** التسعير التلقائي الكامل للطلب */
export function priceOrder(order: Order): OrderPricing {
  const { hub, zoneName, zoneCode } = hubForOrder(order);
  const distanceKm = Math.max(0, order.distanceKm);
  const tier = zoneForDistance(distanceKm);
  const outOfRange = distanceKm >= HANDOFF_DISTANCE_KM || tier.code === "OUT";

  if (outOfRange || !tier.feeEgp) {
    return {
      hub,
      zoneName,
      zoneCode,
      tier,
      distanceKm,
      baseFee: 0,
      handoffFee: 0,
      total: 0,
      listTotal: 0,
      freeDelivery: false,
      etaMinutes: null,
      outOfRange: true,
    };
  }

  const [minKm, maxKm] = tier.distanceKm;
  const span = Math.max(0.001, maxKm - minKm);
  const ratio = Math.min(1, Math.max(0, (distanceKm - minKm) / span));
  // فاتحة عداد + سعر الكيلو، والمناطق البعيدة بتسعيرة مستقلة.
  const meter = meterFare(distanceKm, zoneName);
  const baseFee = meter.fare;
  // فوق نطاق خدمة الهاب (15 كم) يُحوَّل الطلب للهاب التالي برسوم تحويل.
  const handoffFee = hub && distanceKm > hub.radiusKm[1] ? HANDOFF_FEE : 0;

  const eta = tier.etaMinutes
    ? Math.round(tier.etaMinutes[0] + ratio * (tier.etaMinutes[1] - tier.etaMinutes[0]))
    : null;

  const listTotal = roundHalf(baseFee + handoffFee);
  const freeDelivery = isFreeDelivery();

  return {
    hub,
    zoneName,
    zoneCode,
    tier,
    distanceKm,
    meter,
    baseFee,
    handoffFee,
    total: freeDelivery ? 0 : listTotal,
    listTotal,
    freeDelivery,
    etaMinutes: eta,
    outOfRange: false,
  };
}

/** تجميع الطلبات حسب الهاب ثم النطاق */
export function groupOrdersByHub(orders: Order[]) {
  const groups = new Map<
    string,
    { hub: RegionalHub | null; orders: { order: Order; pricing: OrderPricing }[] }
  >();
  for (const order of orders) {
    const pricing = priceOrder(order);
    const key = pricing.hub?.id ?? "unassigned";
    const bucket = groups.get(key) ?? { hub: pricing.hub, orders: [] };
    bucket.orders.push({ order, pricing });
    groups.set(key, bucket);
  }
  return [...groups.values()].sort((a, b) => b.orders.length - a.orders.length);
}

/** زمن التسليم الفعلي بالدقائق من سجل الحالات */
export function deliveryDurationMinutes(order: Order): number | null {
  const start =
    order.statusHistory.find((e) => e.status === "accepted")?.at ?? order.createdAt;
  const end = order.statusHistory.find((e) => e.status === "delivered")?.at;
  if (!end) return null;
  const ms = new Date(end).getTime() - new Date(start).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return null;
  return Math.round(ms / 60000);
}
