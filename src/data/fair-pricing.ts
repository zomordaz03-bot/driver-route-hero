/**
 * تسعيرة عادلة تلقائية لعائد المندوب.
 *
 * تُحسب من ثلاثة مدخلات موضوعية بدل أي رقم عشوائي:
 *  1) تكلفة الوقود الفعلية للمسافة (ذهاب + عودة).
 *  2) أجر الوقت/المجهود (دقائق التنفيذ × أجر الدقيقة).
 *  3) سعر السوق (متوسط المنافسين لكل كيلومتر) كأرضية لا ينزل تحتها العائد.
 *
 * دالة نقية: نفس المدخلات ⇒ نفس النتيجة دائمًا.
 */

import { priceOrder } from "./order-pricing";
import { getFuelSettings } from "./fuel-settings";
import { isSalaryMode } from "./compensation-mode";
import type { Order } from "./types";

/** مرجع تكلفة التشغيل — يُحدَّث عند تغيّر أسعار السوق */
export const COST_MODEL = {
  /** سعر لتر البنزين 80 بالجنيه */
  fuelPriceEgpPerLiter: 15.25,
  /** استهلاك الموتوسيكل: لتر لكل 100 كم */
  litersPer100Km: 2.6,
  /** معامل الرجوع (المندوب يقطع مسافة العودة أيضًا) */
  returnTripFactor: 1.6,
  /** صيانة وإطارات وزيت لكل كيلومتر */
  maintenanceEgpPerKm: 0.35,
  /** أجر الدقيقة للمجهود والانتظار */
  effortEgpPerMinute: 0.55,
  /** دقائق ثابتة لكل طلب: استلام + تسليم + إثباتات */
  fixedHandlingMinutes: 8,
  /** الحد الأدنى العادل لأي طلب */
  minimumPayoutEgp: 12,
  /** نسبة المندوب من سعر التوصيل المعتمد */
  riderShareOfPrice: 0.75,
} as const;

/** متوسط عائد المندوب لكل كيلومتر لدى المنافسين (مرجع سوق) */
export const COMPETITOR_BENCHMARK = [
  { name: "طلبات", egpPerKm: 3.2, minPerOrder: 12 },
  { name: "بريدفاست", egpPerKm: 3.0, minPerOrder: 11 },
  { name: "إنستاشوب", egpPerKm: 3.5, minPerOrder: 13 },
] as const;

const round2 = (n: number) => Math.round(n * 100) / 100;
const roundHalf = (n: number) => Math.round(n * 2) / 2;

export const marketAverageEgpPerKm = round2(
  COMPETITOR_BENCHMARK.reduce((s, c) => s + c.egpPerKm, 0) / COMPETITOR_BENCHMARK.length,
);

export const marketMinimumPerOrder = round2(
  COMPETITOR_BENCHMARK.reduce((s, c) => s + c.minPerOrder, 0) / COMPETITOR_BENCHMARK.length,
);

export type FairPayout = {
  distanceKm: number;
  /** المسافة الفعلية بعد احتساب العودة */
  effectiveKm: number;
  /** معامل الذهاب والعودة المستخدم فعليًا */
  returnTripFactor: number;
  /** سعر لتر البنزين المستخدم في الحساب */
  fuelPricePerLiter: number;
  /** استهلاك المركبة لتر/100كم */
  litersPer100Km: number;
  /** عدد اللترات المستهلكة في رحلة الذهاب والعودة */
  litersUsed: number;
  minutes: number;
  fuelCost: number;
  maintenanceCost: number;
  effortPay: number;
  /** التكلفة + المجهود قبل مقارنة السوق */
  costBased: number;
  /** أرضية السوق (المنافسون) */
  marketFloor: number;
  /** سقف حصة المندوب من سعر التوصيل المعتمد */
  shareCap: number;
  /** العائد النهائي العادل للمندوب */
  payout: number;
  /** سعر التوصيل المعتمد للطلب */
  orderPrice: number;
  /** فرق العائد عن متوسط المنافسين (موجب = أفضل) */
  vsMarket: number;
  /** وضع الإطلاق: المندوب على مرتب شهري ثابت (لا عائد لكل طلب) */
  salaryMode: boolean;
};

/** حساب العائد العادل لطلب معيّن — تلقائي بالكامل */
export function fairPayout(order: Order, priceOverride?: number): FairPayout {
  const fuel = getFuelSettings();
  const pricing = priceOrder(order);
  const salaryMode = isSalaryMode();
  const orderPrice = round2(priceOverride ?? (salaryMode ? pricing.listTotal : pricing.total));
  const distanceKm = Math.max(0, order.distanceKm);
  const effectiveKm = round2(distanceKm * fuel.returnTripFactor);

  const minutes = Math.max(
    COST_MODEL.fixedHandlingMinutes,
    Math.round((pricing.etaMinutes ?? order.etaMinutes ?? 0) + COST_MODEL.fixedHandlingMinutes),
  );

  const litersUsed = round2((effectiveKm * fuel.litersPer100Km) / 100);
  const fuelCost = round2(litersUsed * fuel.fuelPriceEgpPerLiter);
  const maintenanceCost = round2(effectiveKm * COST_MODEL.maintenanceEgpPerKm);
  const effortPay = round2(minutes * COST_MODEL.effortEgpPerMinute);
  const costBased = round2(fuelCost + maintenanceCost + effortPay);

  const marketFloor = round2(
    Math.max(marketMinimumPerOrder, distanceKm * marketAverageEgpPerKm),
  );
  const shareCap = round2(orderPrice * COST_MODEL.riderShareOfPrice);

  // العائد لا ينزل عن التكلفة ولا عن السوق، ولا يتجاوز حصة المندوب من السعر
  // إلا عند الحد الأدنى العادل (حماية للطلبات الصغيرة).
  const target = Math.max(costBased, marketFloor, COST_MODEL.minimumPayoutEgp);
  // في وضع الإطلاق لا يُحتسب عائد لكل طلب — الدخل مرتب شهري ثابت.
  const payout = salaryMode
    ? 0
    : roundHalf(
        shareCap > 0 ? Math.max(COST_MODEL.minimumPayoutEgp, Math.min(target, shareCap)) : target,
      );


  return {
    distanceKm,
    effectiveKm,
    returnTripFactor: fuel.returnTripFactor,
    fuelPricePerLiter: fuel.fuelPriceEgpPerLiter,
    litersPer100Km: fuel.litersPer100Km,
    litersUsed,
    minutes,

    fuelCost,
    maintenanceCost,
    effortPay,
    costBased,
    marketFloor,
    shareCap,
    payout,
    orderPrice,
    vsMarket: round2(payout - marketFloor),
    salaryMode,
  };
}
