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
export type BackendVehicleType = "motorcycle" | "bicycle" | "car" | "foot";

const VEHICLE_MAP: Record<string, BackendVehicleType> = {
  "دراجة نارية": "motorcycle",
  "دراجة": "bicycle",
  "سيارة": "car",
  "مشي": "foot",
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
