/**
 * One sign-in field for "email or Egyptian mobile number" (U75), shared by the
 * customer app, the website and (copied here) the rider app, so all send the
 * exact same login body. Keep this file identical to aho-2026-daqa shared/login-identifier.ts.
 *
 * PHONE_LOGIN_ENABLED gates the shared phone/password login contract.
 * Changing it is JS-only (OTA/web deploy); existing binaries need an update.
 * When disabled, the login screens retain email-only access.
 */
export const PHONE_LOGIN_ENABLED = true;

export type LoginIdentifier = { kind: "email"; email: string } | { kind: "phone"; phone: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Egyptian mobile: 010 / 011 / 012 / 015 + 8 digits (same prefixes as registration). */
const EG_MOBILE = /^01[0125]\d{8}$/;

/** Arabic-Indic (٠-٩) and Persian (۰-۹) digits → 0-9, so a phone typed in Arabic still works. */
export function toLatinDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/**
 * Normalises any common way of writing an Egyptian mobile to `01xxxxxxxxx`:
 * 01012345678, 010 1234 5678, +201012345678, 00201012345678, 201012345678,
 * 1012345678 and the same in Arabic digits. Anything else returns null.
 */
export function normalizeEgyptMobile(raw: string): string | null {
  const compact = toLatinDigits(raw).trim().replace(/[\s\-().‎‏]/g, "");
  if (!/^\+?\d+$/.test(compact)) return null;
  let digits = compact.replace(/^\+/, "");
  if (digits.startsWith("0020")) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith("20") && digits.length === 12) digits = `0${digits.slice(2)}`;
  else if (digits.length === 10 && digits.startsWith("1")) digits = `0${digits}`;
  return EG_MOBILE.test(digits) ? digits : null;
}

/** Decides what the customer typed. `phoneAllowed` follows PHONE_LOGIN_ENABLED by default. */
export function parseLoginIdentifier(raw: string, phoneAllowed: boolean = PHONE_LOGIN_ENABLED): LoginIdentifier | null {
  const value = toLatinDigits(raw).trim();
  if (!value) return null;
  if (value.includes("@")) {
    const email = value.toLowerCase();
    return EMAIL.test(email) ? { kind: "email", email } : null;
  }
  if (!phoneAllowed) return null;
  const phone = normalizeEgyptMobile(value);
  return phone ? { kind: "phone", phone } : null;
}

/** Exactly one of `email` / `phone` is sent — the server never has to guess. */
export function loginBody(id: LoginIdentifier, password: string, client: "mobile" | "web") {
  return id.kind === "email" ? { email: id.email, password, client } : { phone: id.phone, password, client };
}

export function identifierError(phoneAllowed: boolean = PHONE_LOGIN_ENABLED): string {
  return phoneAllowed
    ? "اكتب بريد إلكتروني صحيح أو رقم موبايل مصري (01xxxxxxxxx)."
    : "البريد الإلكتروني غير صحيح. مثال: name@example.com";
}

/** Field copy for the login screens. */
export function identifierCopy(phoneAllowed: boolean = PHONE_LOGIN_ENABLED) {
  return phoneAllowed
    ? { label: "البريد الإلكتروني أو رقم الموبايل", placeholder: "name@example.com / 01xxxxxxxxx", subtitle: "ادخل بريدك أو رقم موبايلك وكلمة المرور للمتابعة" }
    : { label: "البريد الإلكتروني", placeholder: "name@example.com", subtitle: "ادخل بريدك وكلمة المرور للمتابعة" };
}
