import type { CoverageArea } from "@/data/delivery-coverage";
import { pointIsDeliverable } from "@/data/delivery-coverage";
import { haversineKm, isValidPoint } from "@/features/navigation/geo";
import type { GeoPoint, Order } from "@/data/types";

/** المسافة اللي بعدها نعتبر المندوب بعيد عن منطقة الشغل أو الطلبات. */
export const FAR_FROM_HUB_KM = 3;
export const FAR_FROM_ORDERS_KM = 2;

export type DemandHub = { id: string; nameAr: string; nameEn: string; center: GeoPoint };

/** مراكز تقريبية لهابات التشغيل (الجمالية والمنزلة) لما السيرفر مايبعتش حدود. */
export const FALLBACK_HUBS: readonly DemandHub[] = [
  { id: "el-gamaliya", nameAr: "الجمالية", nameEn: "El Gamaliya", center: { lat: 31.1797, lng: 31.8636 } },
  { id: "el-manzala", nameAr: "المنزلة", nameEn: "El Manzala", center: { lat: 31.1594, lng: 31.9372 } },
];

/** مراكز المناطق المفتوحة من الداشبورد (متوسط نقاط الحدود الخارجية). */
export function hubsFromCoverage(areas: readonly CoverageArea[]): DemandHub[] {
  return areas.filter((a) => a.open).flatMap((a) => {
    const ring = a.geometry.type === "Polygon" ? a.geometry.coordinates[0] : a.geometry.coordinates[0]?.[0];
    if (!ring?.length) return [];
    const pts = ring.slice(0, -1);
    const lng = pts.reduce((s, c) => s + (c[0] ?? 0), 0) / pts.length;
    const lat = pts.reduce((s, c) => s + (c[1] ?? 0), 0) / pts.length;
    return [{ id: a.code, nameAr: a.name, nameEn: a.name, center: { lat, lng } }];
  });
}

export type DemandNudge =
  | { kind: "orders"; hub: DemandHub; count: number; distanceKm: number; target: GeoPoint }
  | { kind: "hub"; hub: DemandHub; distanceKm: number; target: GeoPoint };

/**
 * يقرر هل ننبه المندوب يقرب: أولوية للطلبات المفتوحة الحقيقية،
 * وإلا لأقرب هاب مفتوح لو هو بعيد عنه.
 */
export function computeDemandNudge(
  position: GeoPoint | null,
  orders: readonly Pick<Order, "store">[],
  hubs: readonly DemandHub[],
  areas: readonly CoverageArea[] = [],
): DemandNudge | null {
  if (!isValidPoint(position) || !hubs.length) return null;
  const nearestHub = (p: GeoPoint) =>
    hubs.reduce((best, h) => (haversineKm(p, h.center) < haversineKm(p, best.center) ? h : best));

  const stores = orders.map((o) => o.store.location).filter(isValidPoint);
  if (stores.length) {
    const nearest = stores.reduce((b, s) => (haversineKm(position, s) < haversineKm(position, b) ? s : b));
    const d = haversineKm(position, nearest);
    if (d <= FAR_FROM_ORDERS_KM) return null;
    const hub = nearestHub(nearest);
    const count = stores.filter((s) => nearestHub(s).id === hub.id).length;
    return { kind: "orders", hub, count, distanceKm: d, target: nearest };
  }

  if (areas.length && pointIsDeliverable(position, [...areas])) return null;
  const hub = nearestHub(position);
  const d = haversineKm(position, hub.center);
  return d > FAR_FROM_HUB_KM ? { kind: "hub", hub, distanceKm: d, target: hub.center } : null;
}
