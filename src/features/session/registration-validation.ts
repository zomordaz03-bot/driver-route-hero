import { z } from "zod";
import { ApiError } from "@/data/api/http";

export const REGISTRATION_FIELDS = ["fullName", "email", "phone", "password", "nationalId", "city", "vehicle", "center"] as const;
export type RegistrationField = (typeof REGISTRATION_FIELDS)[number];
export type RegistrationErrors = Partial<Record<RegistrationField, string | undefined>>;

export function normalizeRegistrationDigits(value: string) {
  return value.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) - (digit >= "۰" ? 1776 : 1632)));
}

export const registrationSchema = z.object({
  fullName: z.string(),
  email: z.string().trim().toLowerCase().pipe(z.string().regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "اكتب بريد إلكتروني صحيح زي name@example.com")),
  phone: z.string().transform((value) => normalizeRegistrationDigits(value).replace(/[\s()-]/g, "")).pipe(z.string().regex(/^(?:\+?20|0)1[0125]\d{8}$/, "اكتب رقم موبايل مصري من 11 رقمًا يبدأ بـ 010 أو 011 أو 012 أو 015")),
  password: z.string().min(8, "اكتب كلمة مرور من 8 أحرف أو أرقام على الأقل").max(128, "كلمة المرور لازم تكون 128 حرفًا أو أقل"),
  nationalId: z.string(),
  city: z.string(),
  center: z.string(),
  vehicle: z.string(),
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
  name: "fullName", fullname: "fullName", full_name: "fullName", email: "email", phone: "phone", phonenumber: "phone", phone_number: "phone", mobile: "phone",
  password: "password", nationalid: "nationalId", national_id: "nationalId", city: "city", governorate: "city",
  zone: "center", center: "center", area: "center", vehicle: "vehicle", type: "vehicle",
};
function fieldFor(path: string): RegistrationField | undefined {
  return aliases[path.split(".").at(-1)?.toLowerCase() ?? ""];
}

const hints: Record<RegistrationField, string> = {
  fullName: "راجع الاسم واكتبه كاملًا كما هو في البطاقة",
  email: "راجع البريد الإلكتروني؛ لو مسجّل قبل كده، استخدم تسجيل الدخول",
  phone: "راجع رقم الموبايل؛ لو مسجّل قبل كده، استخدم تسجيل الدخول",
  password: "راجع كلمة المرور حسب الشروط المطلوبة",
  nationalId: "راجع الـ14 رقمًا على بطاقتك؛ لا تستخدم رقمًا مسجّلًا لحساب آخر",
  city: "اختر المحافظة من القائمة",
  center: "اختر منطقة تابعة لمحافظتك؛ لو غير متاحة تواصل مع الدعم",
  vehicle: "اختر وسيلة التوصيل من القائمة",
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
  const codes: Record<string, RegistrationField> = { NATIONAL_ID_IN_USE: "nationalId", PHONE_IN_USE: "phone", PHONE_ALREADY_EXISTS: "phone", PHONE_EXISTS: "phone", EMAIL_EXISTS: "email", EMAIL_IN_USE: "email", EMAIL_ALREADY_EXISTS: "email", ZONE_UNAVAILABLE: "center" };
  const coded = codes[error.serverCode ?? ""];
  if (coded) result[coded] = error.message;
  if (!Object.keys(result).length && error.code === "validation") {
    for (const match of error.message.matchAll(/\b(name|fullName|email|phone|password|nationalId|national_id|city|zone)\b/gi)) add(match[0]);
  }
  return result;
}
/** Google/Apple sign-up: the provider already verified the email and there is no password. */
export const socialRegistrationSchema = registrationSchema.omit({ email: true, password: true });
