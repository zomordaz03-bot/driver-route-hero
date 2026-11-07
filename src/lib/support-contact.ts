import { localStore } from "@/lib/storage";

export const DRIVER_SUPPORT_PHONE = "+201286600608";
export const DRIVER_SUPPORT_TEL = `tel:${DRIVER_SUPPORT_PHONE}`;
const KEY = "driver.supportPhone";

/** يحفظ رقم الدعم اللي بيبعته السيرفر لو كان رقم صحيح */
export function setSupportPhone(value: unknown) {
  if (typeof value === "string" && /^\+?\d{8,15}$/.test(value.replace(/\s/g, ""))) {
    localStore.set(KEY, value.replace(/\s/g, ""));
  }
}

export function supportTel(): string {
  const saved = localStore.get<string>(KEY);
  return `tel:${saved || DRIVER_SUPPORT_PHONE}`;
}
