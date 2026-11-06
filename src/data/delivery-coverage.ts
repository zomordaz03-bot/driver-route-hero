import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import type { Polygon, MultiPolygon, FeatureCollection } from "geojson";
import { localStore } from "@/lib/storage";
import { isOperationalHub } from "./operational-hubs";
import type { GeoPoint, Order } from "./types";

export type CoverageArea = { code: string; hubCode: string; name: string; open: boolean; geometry: Polygon | MultiPolygon };
const KEY = "driver.delivery.coverage";
export const COVERAGE_FRESH_MS = 120_000;
function geometry(value: unknown): Polygon | MultiPolygon | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (raw["type"] !== "Polygon" && raw["type"] !== "MultiPolygon") return null;
  const polygons = raw["type"] === "Polygon" ? [raw["coordinates"]] : raw["coordinates"];
  if (!Array.isArray(polygons) || !polygons.length) return null;
  const valid = polygons.every(p => Array.isArray(p) && p.length && p.every(r => Array.isArray(r) && r.length >= 4 && r.every(c => Array.isArray(c) && c.length >= 2 && typeof c[0] === "number" && typeof c[1] === "number" && Number.isFinite(c[0]) && Number.isFinite(c[1]) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90) && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]));
  return valid ? value as Polygon | MultiPolygon : null;
}
/** Extension of the existing rider config; absent permissions never open an area. */
export function applyDeliveryCoverage(hubs: unknown) {
  const areas: CoverageArea[] = [];
  if (Array.isArray(hubs)) for (const item of hubs) {
    if (!item || typeof item !== "object") continue;
    const hub = item as Record<string, unknown>;
    const hubCode = String(hub["code"] ?? hub["hubCode"] ?? hub["id"] ?? hub["_id"] ?? "");
    const operational = isOperationalHub({ code: hubCode, name: String(hub["nameAr"] ?? hub["name"] ?? "") });
    if (!Array.isArray(hub["zones"])) continue;
    for (const item of hub["zones"]) {
      if (!item || typeof item !== "object") continue;
      const zone = item as Record<string, unknown>;
      const boundary = geometry(zone["geometry"]);
      const code = String(zone["code"] ?? zone["zoneCode"] ?? zone["id"] ?? zone["_id"] ?? "");
      if (!boundary || !code || !hubCode) continue;
      areas.push({ code, hubCode, name: String(zone["nameAr"] ?? zone["name"] ?? code), geometry: boundary, open: operational && hub["deliveryEnabled"] === true && zone["deliveryEnabled"] === true });
    }
  }
  localStore.set(KEY, { areas, syncedAt: Date.now() });
}
export function getDeliveryCoverage(): CoverageArea[] {
  const saved = localStore.get<{ areas: CoverageArea[]; syncedAt: number }>(KEY);
  if (!saved) return [];
  const fresh = Date.now() - saved.syncedAt < COVERAGE_FRESH_MS;
  return saved.areas.map(a => ({ ...a, open: fresh && a.open }));
}
export function pointIsDeliverable(point: GeoPoint, areas = getDeliveryCoverage()): boolean {
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return false;
  const matches = areas.filter(a => booleanPointInPolygon([point.lng, point.lat], a.geometry));
  // Explicit closures win over overlapping open areas.
  return matches.some(a => a.open) && !matches.some(a => !a.open);
}
export function orderIsDeliverable(order: Pick<Order, "store" | "customer">, areas = getDeliveryCoverage()) {
  return pointIsDeliverable(order.store.location, areas) && pointIsDeliverable(order.customer.location, areas);
}
export function coverageGeoJSON(areas = getDeliveryCoverage()): FeatureCollection<Polygon | MultiPolygon> {
  return { type: "FeatureCollection", features: areas.map(a => ({ type: "Feature", properties: { code: a.code, name: a.name, open: a.open }, geometry: a.geometry })) };
}