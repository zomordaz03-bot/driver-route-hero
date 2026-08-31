/**
 * خطة التقسيم الجغرافي لمحافظة الدقهلية (Hubs & Zones Plan)
 * المصدر: Dakahlia_Hubs_Zones_Delivery_Plan.xlsx
 *
 * 19 منطقة تشغيل مقسمة على 7 هابات إقليمية.
 * كل هاب يخدم نطاق 15 كم — العجلة داخل نطاق 2 كم.
 * أعلى من 25 كم: تحويل الطلب للهاب التالي.
 */

export interface HubZone {
  /** اسم المنطقة (مركز/مدينة) */
  name: string;
  /** المسافة التقريبية عن الهاب بالكيلومتر */
  distanceKm: readonly [min: number, max: number];
}

export interface RegionalHub {
  id: string;
  /** اسم الهاب الإقليمي */
  name: string;
  /** المناطق التابعة للهاب */
  zones: readonly string[];
  /** نصف قطر التشغيل المقترح (كم) */
  radiusKm: readonly [min: number, max: number];
}

export const DAKAHLIA_HUBS: readonly RegionalHub[] = [
  {
    id: "mansoura",
    name: "المنصورة",
    zones: ["المنصورة", "طلخا", "محلة دمنة"],
    radiusKm: [0, 15],
  },
  {
    id: "belqas",
    name: "بلقاس",
    zones: ["بلقاس", "جمصة", "نبروه", "شربين"],
    radiusKm: [20, 30],
  },
  {
    id: "aga",
    name: "أجا",
    zones: ["أجا", "السنبلاوين", "تمي الأمديد"],
    radiusKm: [20, 30],
  },
  {
    id: "meet-ghamr",
    name: "ميت غمر",
    zones: ["ميت غمر", "بني عبيد"],
    radiusKm: [20, 30],
  },
  {
    id: "dekernes",
    name: "دكرنس",
    zones: ["دكرنس", "شربين"],
    radiusKm: [15, 25],
  },
  {
    id: "minyet-el-nasr",
    name: "منية النصر",
    zones: ["منية النصر", "ميت سلسيل", "الجمالية", "الكردي"],
    radiusKm: [15, 25],
  },
  {
    id: "el-manzala",
    name: "المنزلة",
    zones: ["المنزلة", "المطرية"],
    radiusKm: [10, 20],
  },
];

/** كل مناطق التشغيل الـ19 كقائمة مسطحة */
export const ALL_ZONES: readonly string[] = DAKAHLIA_HUBS.flatMap((h) => h.zones);

/** الهاب المسؤول عن منطقة معينة */
export function hubForZone(zone: string): RegionalHub | undefined {
  return DAKAHLIA_HUBS.find((h) => h.zones.includes(zone));
}

/** نطاق تشغيل العجلة (كم) */
export const BIKE_RADIUS_KM = 2;
/** نطاق خدمة الهاب (كم) */
export const HUB_RADIUS_KM = 15;
/** فوق هذه المسافة يُحوَّل الطلب للهاب التالي */
export const HANDOFF_DISTANCE_KM = 25;

export type DeliveryZoneCode = "A" | "B" | "C" | "D" | "OUT";

export interface DeliveryZoneTier {
  code: DeliveryZoneCode;
  labelAr: string;
  labelEn: string;
  distanceKm: readonly [min: number, max: number];
  /** زمن التوصيل المستهدف بالدقائق */
  etaMinutes: readonly [min: number, max: number] | null;
  /** رسوم التوصيل المقترحة بالجنيه */
  feeEgp: readonly [min: number, max: number] | null;
}

/**
 * نطاقات التوصيل حسب زمن الوصول:
 * A سريع 0-5كم / B عادي 5-10 / C متوسط 10-15 / D بعيد 15-25 / أكثر من 25 خارج النطاق
 */
export const DELIVERY_ZONES: readonly DeliveryZoneTier[] = [
  { code: "A", labelAr: "سريع", labelEn: "Zone A (Fast)", distanceKm: [0, 5], etaMinutes: [15, 25], feeEgp: [10, 15] },
  { code: "B", labelAr: "عادي", labelEn: "Zone B (Normal)", distanceKm: [5, 10], etaMinutes: [25, 40], feeEgp: [15, 25] },
  { code: "C", labelAr: "متوسط", labelEn: "Zone C (Medium)", distanceKm: [10, 15], etaMinutes: [40, 60], feeEgp: [25, 35] },
  { code: "D", labelAr: "بعيد", labelEn: "Zone D (Far)", distanceKm: [15, 25], etaMinutes: [60, 90], feeEgp: [35, 50] },
  { code: "OUT", labelAr: "خارج نطاق الخدمة", labelEn: "Out of range", distanceKm: [25, Infinity], etaMinutes: null, feeEgp: null },
];

/** تحديد نطاق التوصيل من المسافة بالكيلومتر */
export function zoneForDistance(distanceKm: number): DeliveryZoneTier {
  return (
    DELIVERY_ZONES.find((z) => distanceKm >= z.distanceKm[0] && distanceKm < z.distanceKm[1]) ??
    (DELIVERY_ZONES[DELIVERY_ZONES.length - 1] as DeliveryZoneTier)
  );
}
