import { AppError } from "@/data/api/client";

export const DRIVER_REVIEW_HOURS = 48;
export const DRIVER_REVIEW_NOTICE = `بياناتك تحت مراجعة الإدارة، وهيتم تفعيل حسابك خلال ${DRIVER_REVIEW_HOURS === 48 ? "٤٨" : DRIVER_REVIEW_HOURS} ساعة بعد مراجعة البيانات. لو فيه بيانات محتاجة تعديل، الإدارة هتتواصل معاك. تقدر تستخدم التطبيق، لكن مش هتستقبل طلبات إلا بعد تفعيل حسابك من الأدمن.`;
export const DRIVER_REVIEW_NOTICE_EN = `Your details are under administrative review. Activation follows review within ${DRIVER_REVIEW_HOURS} hours. The team will contact you if corrections are needed. You can use the app, but orders are unavailable until an administrator approves your account.`;

export function isDriverActivated(driver: { documentsVerified?: boolean } | null | undefined) {
  return driver?.documentsVerified === true;
}

export function requireDriverActivation(driver: { documentsVerified?: boolean } | null | undefined) {
  if (!isDriverActivated(driver)) throw new AppError("حسابك تحت المراجعة؛ استقبال الطلبات متاح بعد تفعيل الإدارة فقط", "auth");
}