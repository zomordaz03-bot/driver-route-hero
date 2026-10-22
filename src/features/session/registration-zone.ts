/**
 * Picks a real AHO service zone for driver sign-up.
 *
 * The AHO rider endpoint only accepts zone codes it already knows. Drivers can
 * type any governorate/area (admins review it later), so we match what they typed
 * against the live zone list and fall back to the governorate's main zone, then
 * to a default zone, so sign-up never fails because of the area name.
 */
export interface ServiceZone {
  code?: string;
  nameAr?: string;
  nameEn?: string;
  isActive?: boolean;
  hubId?: { code?: string; nameAr?: string } | string | null;
}

/** Governorate → main hub code on the AHO service. */
const GOVERNORATE_HUB: Record<string, string> = {
  القاهرة: "cairo",
  الجيزة: "giza",
  الإسكندرية: "alexandria",
  الدقهلية: "mansoura",
  الشرقية: "zagazig",
  الغربية: "tanta",
  المنوفية: "shebin-el-kom",
  البحيرة: "damanhour",
  القليوبية: "banha",
  "كفر الشيخ": "kafr-el-sheikh-city",
  دمياط: "damietta-city",
  بورسعيد: "port-said-city",
  الإسماعيلية: "ismailia-city",
};

export const DEFAULT_ZONE_CODE = "cairo";

export function normalizeArea(value: string | undefined | null): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/^ال/, "")
    .replace(/\s+ال/g, " ")
    .replace(/[\s\-_]+/g, "");
}

function hubOf(zone: ServiceZone) {
  return typeof zone.hubId === "object" && zone.hubId ? zone.hubId : undefined;
}

function sameName(zone: ServiceZone, key: string) {
  return [zone.nameAr, zone.nameEn, zone.code].some((name) => name && normalizeArea(name) === key);
}

function mainZoneOfHub(zones: ServiceZone[], hubKey: string): ServiceZone | undefined {
  const inHub = zones.filter((zone) => {
    const hub = hubOf(zone);
    return hub && (normalizeArea(hub.code) === hubKey || normalizeArea(hub.nameAr) === hubKey);
  });
  return inHub.find((zone) => zone.code && normalizeArea(zone.code) === normalizeArea(hubOf(zone)?.code)) ?? inHub[0];
}

export function resolveRegistrationZone(
  zones: ServiceZone[],
  city: string,
  center: string,
): string {
  const active = zones.filter((zone) => zone.code && zone.isActive !== false);
  const centerKey = normalizeArea(center);
  const cityKey = normalizeArea(city);

  const pick = (zone: ServiceZone | undefined) => zone?.code;
  const byName = (key: string) => (key ? active.find((zone) => sameName(zone, key)) : undefined);
  const byHub = (key: string) => (key ? mainZoneOfHub(active, key) : undefined);
  const governorateHub = Object.entries(GOVERNORATE_HUB).find(([name]) => normalizeArea(name) === cityKey)?.[1];

  return (
    pick(byName(centerKey)) ??
    pick(byHub(centerKey)) ??
    pick(governorateHub ? byHub(normalizeArea(governorateHub)) : undefined) ??
    pick(byName(cityKey)) ??
    pick(byHub(cityKey)) ??
    pick(active.find((zone) => zone.code === DEFAULT_ZONE_CODE)) ??
    pick(active[0]) ??
    DEFAULT_ZONE_CODE
  );
}
