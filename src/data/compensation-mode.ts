/**
 * نموذج التعويض في مرحلة الإطلاق.
 *
 * launch  = مرتب شهري ثابت للمندوب + توصيل مجاني للعميل (عرض الإطلاق).
 * perOrder = العائد لكل طلب بالتسعيرة العادلة (النموذج الافتراضي بعد الإطلاق).
 *
 * دوال نقية + تخزين محلي بنفس أسلوب إعدادات الوقود.
 */

import { localStore } from "@/lib/storage";

const KEY = "driver.compensation.settings";
const EVENT = "driver:compensation-changed";

export type CompensationModel = "launch" | "perOrder" | "both";
export function compensationModel(value: unknown): CompensationModel {
  return value === "both" || value === "perOrder" ? value : "launch";
}
export function hasSalary(model: CompensationModel) { return model === "launch" || model === "both"; }
export function hasOrderEarnings(model: CompensationModel) { return model === "perOrder" || model === "both"; }

export type CompensationSettings = {
  model: CompensationModel;
  /** المرتب الشهري الثابت بالجنيه */
  monthlySalaryEgp: number;
  /** أيام العمل في الشهر */
  workingDaysPerMonth: number;
  /** ساعات الوردية اليومية */
  shiftHours: number;
  /** الحد الأدنى المستهدف من الطلبات يوميًا */
  dailyOrdersTarget: number;
  /** حافز لكل طلب فوق المستهدف اليومي */
  bonusPerExtraOrderEgp: number;
  /** توصيل مجاني للعميل خلال فترة العرض */
  freeDeliveryForCustomer: boolean;
  /** تاريخ انتهاء عرض التوصيل المجاني (ISO) */
  offerEndsAt: string;
};

export const DEFAULT_COMPENSATION: CompensationSettings = {
  model: "launch",
  monthlySalaryEgp: 6500,
  workingDaysPerMonth: 26,
  shiftHours: 9,
  dailyOrdersTarget: 18,
  bonusPerExtraOrderEgp: 5,
  freeDeliveryForCustomer: true,
  offerEndsAt: new Date(new Date().getFullYear(), new Date().getMonth() + 2, 1).toISOString(),
};

const num = (v: unknown, fallback: number, min = 0) =>
  Number(v) > min ? Number(v) : fallback;

export function getCompensation(): CompensationSettings {
  const saved = localStore.get<Partial<CompensationSettings>>(KEY);
  if (!saved) return DEFAULT_COMPENSATION;
  return {
    model: compensationModel(saved.model),
    monthlySalaryEgp: num(saved.monthlySalaryEgp, DEFAULT_COMPENSATION.monthlySalaryEgp),
    workingDaysPerMonth: num(saved.workingDaysPerMonth, DEFAULT_COMPENSATION.workingDaysPerMonth),
    shiftHours: num(saved.shiftHours, DEFAULT_COMPENSATION.shiftHours),
    dailyOrdersTarget: num(saved.dailyOrdersTarget, DEFAULT_COMPENSATION.dailyOrdersTarget),
    bonusPerExtraOrderEgp: num(
      saved.bonusPerExtraOrderEgp,
      DEFAULT_COMPENSATION.bonusPerExtraOrderEgp,
      -1,
    ),
    freeDeliveryForCustomer: saved.freeDeliveryForCustomer !== false,
    offerEndsAt:
      typeof saved.offerEndsAt === "string" ? saved.offerEndsAt : DEFAULT_COMPENSATION.offerEndsAt,
  };
}

export function setCompensation(next: Partial<CompensationSettings>) {
  localStore.set(KEY, { ...getCompensation(), ...next });
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENT));
}

export function subscribeCompensation(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

/** هل نحن في وضع الإطلاق (مرتب ثابت)؟ */
export function isSalaryMode(): boolean {
  return getCompensation().model === "launch";
}

/** هل التوصيل مجاني للعميل الآن؟ */
export function isFreeDelivery(): boolean {
  const c = getCompensation();
  return c.model === "launch" && c.freeDeliveryForCustomer;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export type SalaryBreakdown = {
  monthlySalary: number;
  perDay: number;
  perHour: number;
  /** أيام مرّت من الشهر الحالي */
  daysElapsed: number;
  daysInMonth: number;
  /** المستحق التقديري حتى اليوم من المرتب */
  accruedThisMonth: number;
  /** المتبقي من المرتب حتى نهاية الشهر */
  remainingThisMonth: number;
  dailyOrdersTarget: number;
  bonusPerExtraOrder: number;
  shiftHours: number;
  offerEndsAt: string;
};

/** تفصيل المرتب الشهري والمستحق التقديري حتى تاريخه */
export function salaryBreakdown(now: Date = new Date()): SalaryBreakdown {
  const c = getCompensation();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysElapsed = Math.min(now.getDate(), daysInMonth);
  const perDay = round2(c.monthlySalaryEgp / Math.max(1, c.workingDaysPerMonth));
  const accrued = round2((c.monthlySalaryEgp * daysElapsed) / daysInMonth);
  return {
    monthlySalary: c.monthlySalaryEgp,
    perDay,
    perHour: round2(perDay / Math.max(1, c.shiftHours)),
    daysElapsed,
    daysInMonth,
    accruedThisMonth: accrued,
    remainingThisMonth: round2(c.monthlySalaryEgp - accrued),
    dailyOrdersTarget: c.dailyOrdersTarget,
    bonusPerExtraOrder: c.bonusPerExtraOrderEgp,
    shiftHours: c.shiftHours,
    offerEndsAt: c.offerEndsAt,
  };
}

/** حافز اليوم بناءً على عدد الطلبات المنفَّذة */
export function dailyBonus(deliveredToday: number): number {
  const c = getCompensation();
  if (!hasSalary(c.model)) return 0;
  const extra = Math.max(0, deliveredToday - c.dailyOrdersTarget);
  return round2(extra * c.bonusPerExtraOrderEgp);
}
