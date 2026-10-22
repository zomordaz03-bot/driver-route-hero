import { z } from "zod";
import { isRegistrationArea } from "@/data/egypt-governorates";
import { ApiError } from "@/data/api/http";

export const REGISTRATION_FIELDS = ["fullName", "phone", "password", "nationalId", "city", "vehicle", "plateNumber", "center"] as const;
export type RegistrationField = (typeof REGISTRATION_FIELDS)[number];
export type RegistrationErrors = Partial<Record<RegistrationField, string | undefined>>;
export const PLATE_VEHICLES = ["دراجة نارية", "سيارة"];

export function normalizeRegistrationDigits(value: string) {
  return value.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) - (digit >= "۰" ? 1776 : 1632)));
}

export const registrationSchema = z.object({
  fullName: z.string().trim().min(2, "اكتب اسمك كاملًا، حرفين على الأقل").max(100, "اختصر الاسم إلى 100 حرف أو أقل"),
  phone: z.string().transform((value) => normalizeRegistrationDigits(value).replace(/[\s()-]/g, "")).pipe(z.string().regex(/^(?:\+?20|0)1[0125]\d{8}$/, "اكتب رقم موبايل مصري من 11 رقمًا يبدأ بـ 010 أو 011 أو 012 أو 015")),
  password: z.string().min(4, "اكتب كلمة مرور من 4 أحرف أو أرقام على الأقل"),
  nationalId: z.string().trim().transform(normalizeRegistrationDigits).pipe(z.string().regex(/^\d{14}$/, "اكتب الـ14 رقمًا الموجودة على البطاقة الشخصية")),
  city: z.string().min(1, "اختر المحافظة التي تسكن فيها"),
  center: z.string().min(1, "اختر المركز أو المنطقة التابعة لمحافظتك"),
  vehicle: z.enum(["دراجة نارية", "دراجة", "سيارة", "مشي"], { errorMap: () => ({ message: "اختر وسيلة التوصيل من القائمة" }) }),
  plateNumber: z.string().trim().max(20, "اكتب رقم اللوحة في 20 حرفًا أو أقل"),
}).superRefine((form, ctx) => {
  if (form.city && form.center && !isRegistrationArea(form.city, form.center)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["center"], message: "اختر منطقة من القائمة التابعة للمحافظة المحددة" });
  }
  if (PLATE_VEHICLES.includes(form.vehicle) && !form.plateNumber) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["plateNumber"], message: "اكتب رقم لوحة المركبة كما هو في الرخصة" });
  }
});

export function validationErrors(error: z.ZodError): RegistrationErrors {
  const errors: RegistrationErrors = {};
  for (const issue of error.issues) {
    const field = fieldFor(issue.path.join("."));
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return errors;
}

const aliases: Record<string, RegistrationField> = {
  name: "fullName", fullname: "fullName", full_name: "fullName", phone: "phone", phonenumber: "phone", phone_number: "phone", mobile: "phone",
  password: "password", nationalid: "nationalId", national_id: "nationalId", city: "city", governorate: "city",
  zone: "center", center: "center", area: "center", vehicle: "vehicle", type: "vehicle", platenumber: "plateNumber", plate_number: "plateNumber",
};
function fieldFor(path: string): RegistrationField | undefined {
  return aliases[path.split(".").at(-1)?.toLowerCase() ?? ""];
}

const hints: Record<RegistrationField, string> = {
  fullName: "راجع الاسم واكتبه كاملًا كما هو في البطاقة",
  phone: "راجع رقم الموبايل؛ لو مسجّل قبل كده، استخدم تسجيل الدخول",
  password: "راجع كلمة المرور حسب الشروط المطلوبة",
  nationalId: "راجع الـ14 رقمًا على بطاقتك؛ لا تستخدم رقمًا مسجّلًا لحساب آخر",
  city: "اختر المحافظة من القائمة",
  center: "اختر منطقة تابعة لمحافظتك؛ لو غير متاحة تواصل مع الدعم",
  vehicle: "اختر وسيلة التوصيل من القائمة",
  plateNumber: "راجع رقم اللوحة واكتبه كما هو في الرخصة",
};

/** Only mark a field when the server actually identifies it; never guess from a generic 400. */
export function registrationServerErrors(error: unknown): RegistrationErrors {
  const result: RegistrationErrors = {};
  if (!(error instanceof ApiError)) return result;
  const add = (path: string, message?: unknown) => {
    const field = fieldFor(path);
    if (field) result[field] = typeof message === "string" && /[\u0600-\u06ff]/.test(message) ? message.slice(0, 300) : hints[field];
  };
  const visit = (value: unknown, depth = 0) => {
    if (depth > 5 || !value || typeof value !== "object") return;
    if (Array.isArray(value)) { value.forEach((item) => visit(item, depth + 1)); return; }
    const record = value as Record<string, unknown>;
    const path = record["path"] ?? record["field"] ?? record["param"];
    if (typeof path === "string") add(path, record["message"] ?? record["msg"]);
    if (Array.isArray(path)) add(path.join("."), record["message"] ?? record["msg"]);
    for (const [key, entry] of Object.entries(record)) {
      if (fieldFor(key) && (typeof entry === "string" || Array.isArray(entry))) add(key, Array.isArray(entry) ? entry[0] : entry);
      if (["errors", "error", "details", "issues", "fieldErrors", "data", "validationErrors"].includes(key)) visit(entry, depth + 1);
    }
  };
  visit(error.details);
  const codes: Record<string, RegistrationField> = { NATIONAL_ID_IN_USE: "nationalId", PHONE_IN_USE: "phone", PHONE_ALREADY_EXISTS: "phone", PHONE_EXISTS: "phone", ZONE_UNAVAILABLE: "center" };
  const coded = codes[error.serverCode ?? ""];
  if (coded) result[coded] = error.message;
  if (!Object.keys(result).length && error.code === "validation") {
    for (const match of error.message.matchAll(/\b(name|fullName|phone|password|nationalId|national_id|city|zone|plateNumber|plate_number)\b/gi)) add(match[0]);
  }
  return result;
}