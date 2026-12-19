import { codeRequestAccepted } from "@/lib/code-delivery";
import { AppError } from "./client";
import { localStore, secureStorage } from "@/lib/storage";
import { savedLocale } from "@/i18n/locale-policy";

/**
 * HTTP client for the shared AHO backend (same backend as the customer app).
 * Everything goes through the same-origin proxy so cookies/auth survive.
 * Implements the v2 contract: envelopes, machine error codes, Idempotency-Key
 * and X-Reauth-Token for financial / sensitive operations.
 */
const BASE_URL = "/api/proxy";
const TOKENS_KEY = "driver.auth.tokens";
const REAUTH_KEY = "driver.auth.reauth";

export type AuthTokens = { accessToken?: string; refreshToken?: string };
type Envelope<T> = { ok?: boolean; success?: boolean; reason?: string; data?: T; message?: string; code?: string };

export type ApiOptions = RequestInit & {
  /** Sends Idempotency-Key so retries never double-charge or double-transition. */
  idempotencyKey?: string;
  /** Sends X-Reauth-Token for withdrawals / phone change / account deletion. */
  reauth?: boolean;
};

/** Lets the native tracking service pick up a renewed or removed access token. */
function announceTokens() {
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") window.dispatchEvent(new Event("driver:tokens-changed"));
}

export function getTokens(): AuthTokens | null {
  return localStore.get<AuthTokens>(TOKENS_KEY);
}

export function setTokens(tokens: AuthTokens) {
  if (!tokens.accessToken && !tokens.refreshToken) return;
  localStore.set(TOKENS_KEY, tokens);
  if (tokens.accessToken) secureStorage.setToken(tokens.accessToken);
  announceTokens();
}

export function clearTokens() {
  localStore.remove(TOKENS_KEY);
  localStore.remove(REAUTH_KEY);
  secureStorage.clearToken();
  announceTokens();
}

type ReauthEntry = { token: string; expiresAt: number };

/** Stores the short-lived re-auth token returned by POST /auth/reauth. */
export function setReauthToken(token: string, expiresInSeconds = 300) {
  localStore.set<ReauthEntry>(REAUTH_KEY, {
    token,
    expiresAt: Date.now() + expiresInSeconds * 1000,
  });
}

export function getReauthToken(): string | null {
  const entry = localStore.get<ReauthEntry>(REAUTH_KEY);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    localStore.remove(REAUTH_KEY);
    return null;
  }
  return entry.token;
}

export function clearReauthToken() {
  localStore.remove(REAUTH_KEY);
}

export function newIdempotencyKey(): string {
  const c = globalThis.crypto;
  if (c && "randomUUID" in c) return c.randomUUID();
  return `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function buildHeaders(init: ApiOptions, isForm: boolean, publicAuth: boolean) {
  const headers = new Headers({ Accept: "application/json", "Accept-Language": savedLocale() });
  if (!isForm) headers.set("Content-Type", "application/json");
  new Headers(init.headers ?? {}).forEach((value, key) => headers.set(key, value));

  const token = getTokens()?.accessToken;
  if (!publicAuth && token && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);
  if (init.idempotencyKey) headers.set("Idempotency-Key", init.idempotencyKey);
  if (init.reauth) {
    const reauth = getReauthToken();
    if (reauth) headers.set("X-Reauth-Token", reauth);
  }
  return headers;
}

let refreshing: Promise<boolean> | null = null;

/**
 * Keeps the driver signed in as long as possible: one shared refresh at a time
 * (so rotated refresh tokens never race), and tokens are only dropped when the
 * server explicitly rejects the refresh token — never on network/server errors.
 */
export function refresh(): Promise<boolean> {
  if (!refreshing) {
    refreshing = doRefresh().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

async function doRefresh(): Promise<boolean> {
  const refreshToken = getTokens()?.refreshToken;
  if (!refreshToken) return false;
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    return false;
  }
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) clearTokens();
    return false;
  }
  const body = (await res.json().catch(() => null)) as (Envelope<AuthTokens & { tokens?: AuthTokens }> & AuthTokens & { tokens?: AuthTokens }) | null;
  const data = body?.data ?? body;
  const tokens = { ...data, ...data?.tokens };
  if (tokens.accessToken) {
    setTokens({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken ?? refreshToken });
    return true;
  }
  return false;
}

/**
 * Stable rider-integration codes (handover 2026-08-28). The backend already
 * answers in Arabic; these keep the wording consistent if it does not.
 */
export const ACCOUNT_EMAIL_TAKEN = "الإيميل ده مسجّل قبل كده على حساب تاني. ادخل بيه، ولو مش فاكر كلمة المرور استخدم «نسيت كلمة المرور».";
export const ACCOUNT_PHONE_TAKEN = "رقم الموبايل ده مسجّل قبل كده على حساب تاني. ادخل بالحساب اللي عليه الرقم، أو استخدم رقم تاني.";

const INTEGRATION_MESSAGES: Record<string, string> = {
  ORDER_TAKEN: "الطلب اتاخد من مندوب تاني",
  INVALID_TRANSITION: "لا يمكن تنفيذ هذه الخطوة من الحالة الحالية",
  RIDER_OFFLINE: "لازم تكون أونلاين علشان تستقبل الطلبات",
  NOT_ASSIGNED: "الطلب ده مش مُسند ليك",
  OUT_OF_ZONE: "الطلب خارج منطقة عملك",
  // handover 2026-09-01 (hubs/zones + rider v3)
  PROOF_REQUIRED: "لازم ترفع صورة الإثبات قبل ما تكمل الخطوة دي",
  OUT_OF_SERVICE_RANGE: "الطلب خارج نطاق الخدمة (أكثر من 25 كم)",
  HUB_MISMATCH: "الطلب تابع لهاب تاني مش الهاب بتاعك",
  VERIFICATION_PROVIDER_UNAVAILABLE:
    "خدمة التحقق من الصورة غير متاحة حاليًا، جرّب تاني بعد شوية",
  LIVENESS_FAILED: "فشل التحقق من الصورة الحية، جرّب في إضاءة أفضل",
  FACE_MATCH_FAILED: "الصورة الشخصية مش مطابقة لصورة البطاقة",
  PHOTO_REUSED: "الصورة دي مستخدمة قبل كده، لازم تصوير جديد",
  DUES_ALREADY_SETTLED: "المبلغ ده اتورد للهاب بالفعل",
  PAYOUT_NOT_READY: "دورة الصرف لسه ما اتقفلتش",
  // handover 2026-09-02 (rider signup + documents)
  NATIONAL_ID_IN_USE: "الرقم القومي ده مسجّل على حساب مندوب تاني. لو الحساب ده بتاعك ادخل بيه، أو كلّم الدعم.",
  // Email/phone already on another account: say so plainly, with what to do next.
  EMAIL_EXISTS: ACCOUNT_EMAIL_TAKEN,
  EMAIL_IN_USE: ACCOUNT_EMAIL_TAKEN,
  EMAIL_ALREADY_EXISTS: ACCOUNT_EMAIL_TAKEN,
  EMAIL_TAKEN: ACCOUNT_EMAIL_TAKEN,
  USER_EXISTS: ACCOUNT_EMAIL_TAKEN,
  PHONE_EXISTS: ACCOUNT_PHONE_TAKEN,
  PHONE_IN_USE: ACCOUNT_PHONE_TAKEN,
  PHONE_ALREADY_EXISTS: ACCOUNT_PHONE_TAKEN,
  PHONE_TAKEN: ACCOUNT_PHONE_TAKEN,
  USE_LIVENESS_ENDPOINT: "الصورة الشخصية لازم تتصور من الكاميرا الحية مش رفع ملف",
  REFERENCES_REQUIRED: "ارفع البطاقة (الوجه) ورخصة القيادة قبل التحقق بالصورة الحية",
  REVIEW_REQUIRED: "طلبك تحت المراجعة اليدوية من فريق العمليات",
  ZONE_UNAVAILABLE: "المنطقة دي مش متاحة حاليًا، اختار منطقة تانية",
};

/** Maps the backend machine code (section 11 of the spec) to the app error kind. */
function kindFor(status: number, code?: string): AppError["code"] {
  if (status === 401 || status === 403) return "auth";
  if (status === 400 || status === 409 || status === 422 || status === 404) return "validation";
  if (code === "RATE_LIMIT" || status === 429) return "validation";
  return "unknown";
}

export class ApiError extends AppError {
  constructor(
    message: string,
    kind: AppError["code"],
    readonly status: number,
    readonly serverCode: string | null,
    readonly details?: unknown,
  ) {
    super(message, kind);
    this.name = "ApiError";
  }
}

export async function api<T = unknown>(path: string, init: ApiOptions = {}): Promise<T> {
  const sendingCode = path === "/auth/request-otp" || path === "/auth/forgot-password";
  const recovery = sendingCode || path === "/auth/reset-password";
  const publicAuth = recovery || path === "/auth/register";
  const isForm = typeof FormData !== "undefined" && init.body instanceof FormData;
  const run = () =>
    fetch(`${BASE_URL}${path}`, {
      ...init,
      credentials: publicAuth ? "omit" : "include",
      headers: buildHeaders(init, isForm, publicAuth),
    });

  let res: Response;
  try {
    res = await run();
  } catch {
    throw new AppError("تعذّر الاتصال بالخادم، تحقّق من الإنترنت", "network");
  }

  if (res.status === 401 && !publicAuth && path !== "/auth/login" && !path.startsWith("/auth/refresh")) {
    if (await refresh()) res = await run();
  }

  let body: Envelope<T> | null = null;
  try {
    body = (await res.json()) as Envelope<T>;
  } catch {
    /* empty body */
  }

  const invalidRecovery = recovery && res.status !== 204 &&
    (!body || typeof body !== "object" || Array.isArray(body) || !Object.keys(body).length);
  const sendFailed = sendingCode && !codeRequestAccepted(body);
  const result = body?.data as { success?: boolean; ok?: boolean; error?: unknown } | null;
  const refused = publicAuth && (result?.success === false || result?.ok === false || result?.error ||
    (body as { error?: unknown } | null)?.error);
  if (!res.ok || sendFailed || refused || invalidRecovery || (path.startsWith("/auth/") && (body?.ok === false || body?.success === false))) {
    const nested = (body as { error?: { code?: string; reason?: string; message?: string } } | null)?.error;
    const code = (recovery ? body?.reason ?? nested?.reason : undefined) ?? body?.code ?? nested?.code ?? null;
    // An expired access token is not a revoked refresh token. Retain the
    // session for a later renewal if the network or auth service is unavailable.
    if (code === "REAUTH_REQUIRED") clearReauthToken();
    throw new ApiError(
      INTEGRATION_MESSAGES[code ?? ""] ||
        body?.message ||
        nested?.message ||
        (sendFailed && "تعذر إرسال الكود") ||
        (res.status >= 500 ? `السيرفر مش بيرد دلوقتي. جرّب تاني بعد شوية. (${res.status})` : `تعذر تنفيذ الطلب. راجع البيانات وجرّب تاني. (${res.status})`),
      kindFor(res.status, code ?? undefined),
      res.status,
      code,
      body,
    );
  }

  return (body?.data ?? (body as unknown)) as T;
}

/** True when the endpoint is not deployed yet, so callers can fall back locally. */
export function isMissingEndpoint(error: unknown): boolean {
  // A path the app proxy refuses is an app wiring error, never a missing backend feature.
  return error instanceof ApiError && error.serverCode !== "PROXY_PATH_BLOCKED" && (error.status === 404 || error.status === 501);
}
