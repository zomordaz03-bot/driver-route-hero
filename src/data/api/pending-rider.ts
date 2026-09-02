/**
 * ملف تسجيل المندوب المؤقت.
 *
 * الباك اند بيحمي `POST /rider/register` بالتوكن، يعني لازم الرقم يتأكد بالكود
 * الأول. فبنخزّن بيانات شاشة التسجيل هنا، وبعد نجاح الـ OTP بنرقّي الحساب
 * من عميل إلى مندوب بنفس البيانات.
 */
import { localStore } from "@/lib/storage";

const KEY = "driver.auth.pendingRider";

export type PendingRiderProfile = {
  fullName: string;
  phone: string;
  nationalId: string;
  city: string;
  vehicle: string;
  center: string;
  plateNumber?: string;
};

/** الأنواع اللي بيقبلها الباك اند في vehicle.type */
export type BackendVehicleType = "motorcycle" | "bicycle" | "car";

const VEHICLE_MAP: Record<string, BackendVehicleType> = {
  "دراجة نارية": "motorcycle",
  "دراجة": "bicycle",
  "سيارة": "car",
  "مشي": "bicycle",
};

export function vehicleTypeCode(vehicle: string): BackendVehicleType {
  return VEHICLE_MAP[vehicle.trim()] ?? "motorcycle";
}

export function setPendingRiderProfile(profile: PendingRiderProfile) {
  localStore.set(KEY, profile);
}

export function getPendingRiderProfile(phone?: string): PendingRiderProfile | null {
  const saved = localStore.get<PendingRiderProfile>(KEY);
  if (!saved) return null;
  if (!phone) return saved;
  const norm = (v: string) => v.replace(/\D/g, "").slice(-10);
  return norm(saved.phone) === norm(phone) ? saved : null;
}

export function clearPendingRiderProfile() {
  localStore.remove(KEY);
}

/** يحوّل الأرقام العربية/الفارسية لأرقام غربية ويشيل المسافات والشرط. */
export function normalizeDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\s-]/g, "");
}
