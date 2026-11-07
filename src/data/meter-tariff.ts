/**
 * تسعيرة العداد (زي طلبات وأوبر إيتس):
 * فاتحة عداد تشمل أول كيلومترات، بعدها سعر لكل كيلو، وحد أدنى للطلب.
 * المناطق البعيدة جدًا (فوق مسافة معينة أو مناطق محددة بالاسم) لها تسعيرة مستقلة تمامًا.
 *
 * القيم دي افتراضية لحد ما الإدارة تحدد الأسعار النهائية.
 */

export type MeterTariff = {
  code: "standard" | "remote";
  labelAr: string;
  /** فاتحة العداد بالجنيه */
  openingFare: number;
  /** الكيلومترات المشمولة في الفاتحة */
  includedKm: number;
  /** سعر كل كيلو بعد المشمول */
  perKm: number;
  /** أقل سعر للطلب */
  minimumFare: number;
};

export const STANDARD_TARIFF: MeterTariff = {
  code: "standard",
  labelAr: "التسعيرة العادية",
  openingFare: 15,
  includedKm: 2,
  perKm: 4,
  minimumFare: 15,
};

export const REMOTE_TARIFF: MeterTariff = {
  code: "remote",
  labelAr: "تسعيرة المناطق البعيدة",
  openingFare: 35,
  includedKm: 3,
  perKm: 6,
  minimumFare: 40,
};

/** من المسافة دي وأكتر الطلب يتحسب بتسعيرة المناطق البعيدة */
export const REMOTE_FROM_KM = 15;

/** مناطق بعيدة دايمًا بتسعيرة خاصة مهما كانت المسافة */
export const REMOTE_ZONES: readonly string[] = ["جمصة", "المطرية", "المنزلة", "الكردي"];

export type MeterFare = {
  tariff: MeterTariff;
  openingFare: number;
  extraKm: number;
  distanceFee: number;
  /** الأجرة بعد الحد الأدنى */
  fare: number;
};

const roundHalf = (n: number) => Math.round(n * 2) / 2;

import { localStore } from "@/lib/storage";

export const SERVER_RATES_KEY = "driver.pricing.serverRates";
type ServerRates = { baseFee?: number; perKm?: number };

/** أسعار الإدارة (فاتحة العداد وسعر الكيلو) تغلب الافتراضي لو وصلت من السيرفر */
export function standardTariff(): MeterTariff {
  const r = localStore.get<ServerRates>(SERVER_RATES_KEY) ?? {};
  const base = Number(r.baseFee) > 0 ? Number(r.baseFee) : null;
  const perKm = Number(r.perKm) >= 0 && r.perKm !== undefined ? Number(r.perKm) : null;
  return {
    ...STANDARD_TARIFF,
    ...(base !== null ? { openingFare: base, minimumFare: base } : {}),
    ...(perKm !== null ? { perKm } : {}),
  };
}

export function tariffFor(distanceKm: number, zoneName: string | null): MeterTariff {
  if (distanceKm >= REMOTE_FROM_KM) return REMOTE_TARIFF;
  if (zoneName && REMOTE_ZONES.includes(zoneName)) return REMOTE_TARIFF;
  return standardTariff();
}

export function meterFare(distanceKm: number, zoneName: string | null): MeterFare {
  const km = Math.max(0, distanceKm);
  const tariff = tariffFor(km, zoneName);
  const extraKm = Math.round(Math.max(0, km - tariff.includedKm) * 10) / 10;
  const distanceFee = roundHalf(extraKm * tariff.perKm);
  const fare = Math.max(tariff.minimumFare, roundHalf(tariff.openingFare + distanceFee));
  return { tariff, openingFare: tariff.openingFare, extraKm, distanceFee, fare };
}
