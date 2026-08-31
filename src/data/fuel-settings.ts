/**
 * إعدادات الوقود والاستهلاك الفعلية للمندوب.
 *
 * تُقرأ من تخزين التطبيق (يمكن للمندوب تحديث سعر اللتر عند تغيّره)،
 * وتعود للقيم المرجعية في COST_MODEL عند غياب أي قيمة محفوظة.
 */

import { localStore } from "@/lib/storage";
import { COST_MODEL } from "./fair-pricing";

const KEY = "driver.fuel.settings";
const EVENT = "driver:fuel-settings-changed";

export type FuelSettings = {
  /** سعر لتر البنزين بالجنيه */
  fuelPriceEgpPerLiter: number;
  /** استهلاك المركبة: لتر لكل 100 كم */
  litersPer100Km: number;
  /** معامل الرجوع (ذهاب + عودة) */
  returnTripFactor: number;
};

export const DEFAULT_FUEL_SETTINGS: FuelSettings = {
  fuelPriceEgpPerLiter: COST_MODEL.fuelPriceEgpPerLiter,
  litersPer100Km: COST_MODEL.litersPer100Km,
  returnTripFactor: COST_MODEL.returnTripFactor,
};

export function getFuelSettings(): FuelSettings {
  const saved = localStore.get<Partial<FuelSettings>>(KEY);
  if (!saved) return DEFAULT_FUEL_SETTINGS;
  return {
    fuelPriceEgpPerLiter:
      Number(saved.fuelPriceEgpPerLiter) > 0
        ? Number(saved.fuelPriceEgpPerLiter)
        : DEFAULT_FUEL_SETTINGS.fuelPriceEgpPerLiter,
    litersPer100Km:
      Number(saved.litersPer100Km) > 0
        ? Number(saved.litersPer100Km)
        : DEFAULT_FUEL_SETTINGS.litersPer100Km,
    returnTripFactor:
      Number(saved.returnTripFactor) >= 1
        ? Number(saved.returnTripFactor)
        : DEFAULT_FUEL_SETTINGS.returnTripFactor,
  };
}

export function setFuelSettings(next: Partial<FuelSettings>) {
  localStore.set(KEY, { ...getFuelSettings(), ...next });
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENT));
}

export function subscribeFuelSettings(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
