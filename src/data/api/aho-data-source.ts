import { identifierError, loginBody, parseLoginIdentifier } from "@/lib/login-identifier";
import { mapShiftFinance } from "@/features/wallet/shift-finance";
import { AppError } from "./client";
import { orderIsDeliverable } from "../delivery-coverage";
import { syncRemoteConfig } from "../remote-config";
import { requireDriverActivation } from "@/features/session/driver-review-policy";
import { resolveRegistrationZone, type ServiceZone } from "@/features/session/registration-zone";
import { ApiError, api, clearTokens, getTokens, isMissingEndpoint, newIdempotencyKey, setTokens } from "./http";
import type { AuthTokens } from "./http";
import { BACKEND_STATUS, mapDriver, mapOrder } from "./mappers";
import type { RawOrder, RawUser } from "./mappers";
import { fromPiasters } from "./mappers";
import type { DataSource } from "../repositories/contracts";
import type {
  AppNotification,
  Driver,
  DriverAvailability,
  EarningsRange,
  EarningsSummary,
  Order,
  OrderStatus,
  Page,
  Session,
  Wallet,
  WalletTransaction,
  WithdrawalMethod,
  WithdrawalRequest,
  WithdrawalStatus,
} from "../types";
import { listWithdrawals } from "@/data/withdrawals-store";
import {
  applyLedgerToSummary,
  applyLedgerToWallet,
  computeOrderEarnings,
  recordCancellation,
  recordStatusEarnings,
} from "@/data/earnings-ledger";
import { localStore, secureStorage } from "@/lib/storage";
import {
  oauthErrorMessage,
  oauthRequestBody,
  oauthRoleError,
  parseOAuthResponse,
  registrationDraft,
  type OAuthPayload,
  type OAuthUser,
  type SocialProvider,
  type SocialRegistrationDraft,
} from "@/features/session/social-auth";
import { updateRiderIdentity } from "./rider-api";
import {
  appendStatusEvent,
  availabilityForStatus,
  canTransition,
  isAssigned as isAssignedStatus,
  nextStatus,
} from "@/features/orders/order-flow";
import { clearLocalProgress, mergeLocalStatus, setLocalProgress } from "@/data/order-progress";
import { getProofPhotoId } from "@/features/orders/proof-photo";
import { confirmCashCollection, pendingCashConfirmation } from "@/features/orders/cash-confirmation";
import {
  clearPendingRiderProfile,
  getPendingRiderProfile,
  setPendingRiderProfile,
  vehicleTypeCode,
  normalizeDigits,
} from "./pending-rider";

const PAGE_SIZE = 8;
const AVAILABILITY_KEY = "driver.availability";

function getAvailability(): DriverAvailability {
  return localStore.get<DriverAvailability>(AVAILABILITY_KEY) ?? "offline";
}

function paginate<T>(items: T[], cursor = 0): Page<T> {
  const slice = items.slice(cursor, cursor + PAGE_SIZE);
  const next = cursor + PAGE_SIZE;
  return { items: slice, nextCursor: next < items.length ? next : null };
}

/** Accepts either a bare array or the v2 `{ items, nextCursor }` envelope. */
function readPage<T>(raw: unknown): { items: T[]; nextCursor: number | null } | null {
  if (Array.isArray(raw)) return { items: raw as T[], nextCursor: null };
  if (raw && typeof raw === "object") {
    const record = raw as Record<string, unknown>;
    const items = record["items"] ?? record["orders"] ?? record["data"];
    if (Array.isArray(items)) {
      const next = record["nextCursor"];
      return { items: items as T[], nextCursor: typeof next === "number" ? next : null };
    }
  }
  return null;
}

async function currentUser(): Promise<RawUser> {
  const user = await api<RawUser>("/rider/me").catch(async (error) => {
    if (!isMissingEndpoint(error)) throw error;
    return api<RawUser>("/auth/me");
  });
  if (!user) throw new AppError("انتهت الجلسة، سجّل الدخول مرة أخرى", "auth");
  return user;
}

/**
 * Canonical listing (handover 2026-08-28): `/rider/orders/available` and
 * `/rider/orders/history` are page-based. Falls back to the v2 cursor feed and
 * then to the v1 unfiltered feed when a route is not deployed.
 */
async function listCanonical(
  kind: "available" | "history",
  cursor = 0,
): Promise<Page<Order> | null> {
  const page = Math.floor(cursor / PAGE_SIZE) + 1;
  try {
    const raw = await api<Record<string, unknown>>(
      `/rider/orders/${kind}?page=${page}&limit=${PAGE_SIZE}`,
    );
    const result = readPage<RawOrder>(raw);
    if (!result) throw new AppError("تعذّر قراءة قائمة الطلبات من الخادم", "unknown");
    const items = result.items;
    const hasMore =
      raw?.["hasMore"] === true ||
      (typeof raw?.["total"] === "number" && cursor + items.length < (raw["total"] as number));
    return {
      items: items.map(mapOrder),
      nextCursor: result.nextCursor ?? (hasMore ? cursor + PAGE_SIZE : null),
    };
  } catch (error) {
    if (isMissingEndpoint(error)) return null;
    throw error;
  }
}

/** v2 server-side listing; falls back to the v1 unfiltered feed when absent. */
async function listOrders(
  status: "pending" | "assigned" | "history",
  cursor = 0,
): Promise<Page<Order> | null> {
  try {
    const raw = await api<unknown>(
      `/rider/orders?status=${status}&cursor=${cursor}&limit=${PAGE_SIZE}`,
    );
    const page = readPage<RawOrder>(raw);
    if (!page) return null;
    return { items: page.items.map(mapOrder), nextCursor: page.nextCursor };
  } catch (error) {
    if (isMissingEndpoint(error)) return null;
    throw error;
  }
}

/** Legacy path: fetch everything and filter locally (v1 backends). */
async function fetchOrders(query = ""): Promise<Order[]> {
  const raw = await api<RawOrder[] | { orders?: RawOrder[] }>(`/rider/orders${query}`);
  const list = Array.isArray(raw) ? raw : (raw?.orders ?? []);
  return list.map(mapOrder).map((order) => ({
    ...order,
    status: mergeLocalStatus(order.id, order.status),
  }));
}

const isAssigned = (order: Order) => isAssignedStatus(order);

function sumPayouts(orders: Order[]) {
  return orders.reduce((total, order) => total + order.driverPayout, 0);
}

function withinRange(iso: string, range: EarningsRange) {
  const date = new Date(iso).getTime();
  const now = Date.now();
  const days = range === "today" ? 1 : range === "week" ? 7 : 30;
  return now - date <= days * 24 * 60 * 60 * 1000;
}

function mapWithdrawal(raw: Record<string, unknown>): WithdrawalRequest {
  return {
    id: String(raw["id"] ?? raw["_id"] ?? ""),
    amount: fromPiasters(raw["amount"]),
    method: (raw["method"] ?? "instapay") as WithdrawalMethod,
    destination: String(raw["destination"] ?? ""),
    status: (raw["status"] ?? "pending") as WithdrawalStatus,
    createdAt: String(raw["createdAt"] ?? new Date().toISOString()),
    note: typeof raw["note"] === "string" ? (raw["note"] as string) : undefined,
  };
}

/** Old dev-bypass storage key; only cleared now, never read. */
export const DEV_OTP_KEY = "driver.auth.devOtp";
const OTP_REQUEST_KEY = "driver.auth.otpRequest";

/** handover v4 (2026-09-03): request-ID OTP metadata for the verify screen. */
export type OtpRequestMeta = {
  requestId: string;
  phone: string;
  phoneMasked?: string | undefined;
  resendAfterSeconds: number;
  expiresAt: number;
};

export function getOtpRequestMeta(): OtpRequestMeta | null {
  return localStore.get<OtpRequestMeta>(OTP_REQUEST_KEY);
}

/** Phone codes go to WhatsApp (Twilio Verify on the backend), like password reset. */
export const OTP_CHANNEL = "whatsapp" as const;

/**
 * Requests the OTP. The v4 request-ID endpoint (`/auth/otp/request`) is tried
 * first; the legacy `/auth/request-otp` stays as the fallback. Codes are sent
 * and checked only by the official backend (WhatsApp); none is ever echoed here.
 */
async function requestOtpCode(phone: string): Promise<OtpRequestMeta | null> {
  try {
    const raw = await api<Record<string, unknown>>("/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ phone, channel: OTP_CHANNEL }),
      idempotencyKey: newIdempotencyKey(),
    });
    const requestId = typeof raw?.["requestId"] === "string" ? (raw["requestId"] as string) : "";
    if (requestId) {
      const meta: OtpRequestMeta = {
        requestId,
        phone,
        phoneMasked:
          typeof raw["phoneMasked"] === "string" ? (raw["phoneMasked"] as string) : undefined,
        resendAfterSeconds:
          typeof raw["resendAfterSeconds"] === "number" ? (raw["resendAfterSeconds"] as number) : 60,
        expiresAt:
          Date.now() +
          (typeof raw["expiresInSeconds"] === "number" ? (raw["expiresInSeconds"] as number) : 300) *
            1000,
      };
      localStore.set(OTP_REQUEST_KEY, meta);
      localStore.remove(DEV_OTP_KEY);
      return meta;
    }
  } catch (error) {
    if (!isMissingEndpoint(error)) throw error;
  }

  // The code goes only to the rider's WhatsApp; the app never reads a code from the response.
  await api<unknown>("/auth/request-otp", {
    method: "POST",
    body: JSON.stringify({ phone, channel: OTP_CHANNEL }),
  });
  localStore.remove(DEV_OTP_KEY);
  return null;
}

/**
 * The phone has a base account but the driver step never finished (e.g. an
 * earlier sign-up attempt). Re-submitting the sign-up form with the same phone
 * and password completes it.
 */
export class IncompleteRiderError extends AppError {
  constructor() {
    super("حسابك اتعمل بس بيانات المندوب لسه مكملتش. كمّل التسجيل بنفس الإيميل وكلمة المرور وهيدخلك على طول.", "auth");
    this.name = "IncompleteRiderError";
  }
}

/** Preserve review data; upstream rejection must not silently discard fields. */
async function registerRider(
  pending: ReturnType<typeof getPendingRiderProfile> & object,
): Promise<AuthTokens & { user?: RawUser }> {
  const type = vehicleTypeCode(pending.vehicle);
  const vehicle: Record<string, unknown> = { type };
  // عقد 2026-09-02: اللوحة مطلوبة للموتوسيكل والسيارة فقط، وتُحذف للدراجة.
  if (pending.plateNumber && type !== "bicycle") vehicle["plateNumber"] = pending.plateNumber;
  const payload: Record<string, unknown> = {
    name: pending.fullName,
    city: pending.city,
    ...(pending.center ? { zone: pending.center } : {}),
    nationalId: pending.nationalId,
    vehicle,
  };
  return api<AuthTokens & { user?: RawUser }>("/rider/register", {
    method: "POST",
    body: JSON.stringify(payload),
    idempotencyKey: newIdempotencyKey(),
  });
}

/**
 * Step 2 of driver sign-up: the signed-in base account (email or Google/Apple)
 * becomes a rider with city/zone/nationalId/vehicle, then the session is saved.
 */
async function upgradeToRider(input: { fullName: string; nationalId: string; city: string; vehicle: string; center?: string }): Promise<Session> {
  const type = vehicleTypeCode(input.vehicle);
  const vehicle: Record<string, unknown> = { type };
  // Backend requires a plate for motorcycle/car; the app no longer asks for it.
  if (type !== "bicycle") vehicle["plateNumber"] = "قيد الاستخراج";
  // The rider endpoint only accepts known zone codes; map whatever the driver
  // typed to a real zone so the area name never blocks sign-up (admins review it).
  let zones: ServiceZone[] = [];
  try {
    const raw = await api<ServiceZone[] | { items?: ServiceZone[] }>("/zones");
    zones = Array.isArray(raw) ? raw : (raw?.items ?? []);
  } catch {
    zones = [];
  }
  const zone = resolveRegistrationZone(zones, input.city, input.center ?? "");
  const upgraded = await api<AuthTokens & { user?: RawUser; tokens?: AuthTokens }>("/rider/register", {
    method: "POST",
    body: JSON.stringify({
      name: input.fullName.trim() || "مندوب أهو",
      city: input.city.trim() || "القاهرة",
      zone,
      nationalId: input.nationalId.trim(),
      vehicle,
    }),
    idempotencyKey: newIdempotencyKey(),
  });
  const tokens = { ...upgraded, ...upgraded.tokens };
  setTokens(tokens);
  const user = tokens.user ?? (await currentUser());
  const token = tokens.accessToken ?? getTokens()?.accessToken ?? "cookie-session";
  secureStorage.setToken(token);
  localStore.remove("driver.useMockData");
  return { token, driver: mapDriver(user, getAvailability()) };
}

export const ahoDataSource: DataSource = {
  auth: {
    async login({ identifier, password }) {
      // Mobile bearer flow, including the real Google Play review account.
      // Email or Egyptian mobile, exactly one of them in the body (U75 contract).
      const id = parseLoginIdentifier(identifier);
      if (!id) throw new AppError(identifierError(), "validation");
      if (password.length < 6) throw new AppError("كلمة المرور لازم تكون 6 حروف أو أرقام على الأقل", "validation");
      const response = await api<AuthTokens & { user?: RawUser; tokens?: AuthTokens }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(loginBody(id, password, "mobile")),
      });
      const tokens = { ...response, ...response.tokens };
      setTokens(tokens);
      let user = tokens.user ?? (await currentUser());
      const RIDER_ROLES = ["rider", "driver", "captain", "delivery", "courier"];
      const roleOf = (u: RawUser) => (typeof u.role === "string" ? u.role.toLowerCase() : "");
      const role = roleOf(user);
      if (role && !RIDER_ROLES.includes(role)) {
        clearTokens();
        if (role === "customer") throw new IncompleteRiderError();
        throw new AppError(
          `هذا الحساب مسجّل كحساب ${role} وليس مندوبًا. اطلب من إدارة أهو تحويل الحساب لحساب مندوب.`,
          "auth",
        );
      }
      const token = tokens.accessToken ?? "cookie-session";
      secureStorage.setToken(token);
      localStore.remove("driver.useMockData");
      return { token, driver: mapDriver(user, getAvailability()) };
    },
    async register(input) {
      // The base account and the code are verified together by the customer API.
      if (!/^\d{6}$/.test(input.code)) throw new AppError("اكتب الكود المكوّن من 6 أرقام", "validation");
      const phone = normalizeDigits(input.phone).replace(/[\s()-]/g, "");
      const email = input.email.trim().toLowerCase();
      let base: AuthTokens & { user?: RawUser; tokens?: AuthTokens };
      try {
        base = await api<AuthTokens & { user?: RawUser; tokens?: AuthTokens }>("/auth/register", {
          method: "POST",
          body: JSON.stringify({ name: input.fullName.trim(), email, phone, password: input.password, code: input.code, client: "mobile" }),
          idempotencyKey: newIdempotencyKey(),
        });
      } catch (error) {
        // A previous attempt may have created the account but failed at the rider step.
        if (!(error instanceof ApiError) || !["PHONE_EXISTS", "EMAIL_EXISTS"].includes(error.serverCode ?? "")) throw error;
        try {
          base = await api<AuthTokens & { user?: RawUser; tokens?: AuthTokens }>("/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password: input.password, client: "mobile" }),
          });
        } catch {
          throw error;
        }
        const role = typeof base.user?.role === "string" ? base.user.role.toLowerCase() : "";
        if (role !== "customer") throw error;
      }
      const issued = base?.tokens ?? base;
      if (!issued?.accessToken) throw new AppError("تعذر تسجيل الدخول", "auth");
      setTokens(issued);
      return upgradeToRider(input);
    },

    async requestOtp({ phone }) {
      await requestOtpCode(phone);
      return { otpRequired: true, phone };
    },
    async verifyOtp({ phone, code }): Promise<Session> {
      // v4: verify by request ID when the code came from /auth/otp/request.
      const meta = getOtpRequestMeta();
      let tokens: AuthTokens & { user?: RawUser };
      if (meta && meta.phone === phone && meta.expiresAt > Date.now()) {
        try {
          tokens = await api<AuthTokens & { user?: RawUser }>("/auth/otp/verify", {
            method: "POST",
            body: JSON.stringify({ requestId: meta.requestId, phone, code }),
          });
          localStore.remove(OTP_REQUEST_KEY);
        } catch (error) {
          if (!isMissingEndpoint(error)) throw error;
          tokens = await api<AuthTokens & { user?: RawUser }>("/auth/verify-otp", {
            method: "POST",
            body: JSON.stringify({ phone, code }),
          });
        }
      } else {
        tokens = await api<AuthTokens & { user?: RawUser }>("/auth/verify-otp", {
          method: "POST",
          body: JSON.stringify({ phone, code }),
        });
      }
      // The backend may return bearer tokens, or set httpOnly session cookies only.
      setTokens(tokens);
      let accessToken = tokens.accessToken;
      let user = tokens.user ?? (await currentUser());
      const RIDER_ROLES = ["rider", "driver", "captain", "delivery", "courier"];
      const roleOf = (u: RawUser) => (typeof u.role === "string" ? u.role.toLowerCase() : "");

      // ترقية الحساب لمندوب بعد تأكيد الرقم لو المستخدم جاي من شاشة التسجيل.
      const pending = getPendingRiderProfile(phone);
      if (pending && !RIDER_ROLES.includes(roleOf(user))) {
        const upgraded = await registerRider(pending);
        setTokens(upgraded);
        // الرقم القومي ورقم اللوحة بيتكملوا على البروفايل عشان يظهروا للأدمن.
        await updateRiderIdentity({
          nationalId: pending.nationalId,
          plateNumber: pending.plateNumber,
          vehicleType: vehicleTypeCode(pending.vehicle),
        }).catch(() => false);
        accessToken = upgraded.accessToken ?? accessToken;
        user = upgraded.user ?? (await currentUser());
        clearPendingRiderProfile();
      } else if (pending) {
        clearPendingRiderProfile();
      }

      // Backends label the delivery role differently; accept every known alias
      // and only reject an account that is clearly a customer/merchant one.
      const role = roleOf(user);
      if (role && !RIDER_ROLES.includes(role)) {
        clearTokens();
        throw new AppError(
          `هذا الرقم مسجّل كحساب ${role === "customer" ? "عميل" : role} وليس مندوبًا. ` +
            "سجّل من شاشة «إنشاء حساب مندوب» أو اطلب من إدارة أهو تحويل الرقم لحساب مندوب.",
          "auth",
        );
      }
      const token = accessToken ?? "cookie-session";
      secureStorage.setToken(token);
      return {
        token,
        driver: mapDriver(user, getAvailability()),
      };
    },

    async requestPasswordReset({ email }) {
      const { requestResetCode } = await import("@/features/session/email-otp");
      await requestResetCode({ kind: "email", email: email.trim().toLowerCase() });
      return { sent: true };
    },
    async logout() {
      await api("/auth/logout", { method: "POST" }).catch(() => undefined);
      clearTokens();
    },
  },

  driver: {
    async getProfile(): Promise<Driver> {
      const user = await currentUser();
      const serverAvailability = (user as Record<string, unknown>)["availability"];
      const availability =
        typeof serverAvailability === "string"
          ? (serverAvailability as DriverAvailability)
          : getAvailability();
      localStore.set(AVAILABILITY_KEY, availability);
      return mapDriver(user, availability);
    },
    async setAvailability(status: DriverAvailability): Promise<Driver> {
      if (status !== "offline") requireDriverActivation(await currentUser());
      // Canonical POST /rider/status only knows online/offline; the richer
      // internal states stay on the legacy availability route.
      if (status === "online" || status === "offline") {
        try {
          const raw = await api<RawUser | null>("/rider/status", {
            method: "POST",
            body: JSON.stringify({ status }),
          });
          localStore.set(AVAILABILITY_KEY, status);
          if (raw && (raw.id || raw._id)) return mapDriver(raw, status);
          return mapDriver(await currentUser(), status);
        } catch (error) {
          if (!isMissingEndpoint(error)) throw error;
        }
      }
      try {
        const raw = await api<RawUser | null>("/rider/availability", {
          method: "PATCH",
          body: JSON.stringify({ availability: status }),
        });
        localStore.set(AVAILABILITY_KEY, status);
        if (raw && (raw.id || raw._id)) return mapDriver(raw, status);
      } catch (error) {
        // 409 HAS_ACTIVE_ORDER and friends must surface to the UI.
        if (!isMissingEndpoint(error)) throw error;
        localStore.set(AVAILABILITY_KEY, status);
      }
      return mapDriver(await currentUser(), status);
    },
  },

  orders: {
    async listAvailable(cursor = 0) {
      if ((await currentUser()).documentsVerified !== true) return { items: [], nextCursor: null };
      const canonical = await listCanonical("available", cursor);
      if (canonical) return { ...canonical, items: canonical.items.filter(order => orderIsDeliverable(order)) };
      const page = await listOrders("pending", cursor);
      if (page) return { ...page, items: page.items.filter(order => orderIsDeliverable(order)) };
      if (getAvailability() === "offline") return { items: [], nextCursor: null };
      const orders = await fetchOrders();
      return paginate(
        orders.filter((order) => (order.status === "pending" || order.status === "offered") && orderIsDeliverable(order)),
        cursor,
      );
    },
    async getActive() {
      try {
        const raw = await api<RawOrder | null>("/rider/orders/active");
        if (raw && (raw["id"] || raw["_id"])) return mapOrder(raw);
        if (raw === null) return null;
      } catch (error) {
        if (!isMissingEndpoint(error)) throw error;
      }
      const page = await listOrders("assigned");
      if (page) return page.items.find(isAssigned) ?? page.items[0] ?? null;
      const orders = await fetchOrders();
      return orders.find(isAssigned) ?? null;
    },
    async getById(id: string) {
      try {
        const raw = await api<RawOrder>(`/rider/orders/${id}`);
        if (raw) return mapOrder(raw);
      } catch (error) {
        if (!isMissingEndpoint(error)) throw error;
      }
      const orders = await fetchOrders();
      const found = orders.find((order) => order.id === id);
      if (!found) throw new AppError("الطلب غير موجود", "validation");
      return found;
    },
    async accept(id: string) {
      requireDriverActivation(await currentUser());
      await syncRemoteConfig(true);
      const offered = await ahoDataSource.orders.getById(id);
      if (!orderIsDeliverable(offered)) throw new AppError("الاستلام أو التسليم خارج المناطق المفتوحة من الإدارة في الجمالية والمنزلة", "validation");
      try {
        const raw = await api<RawOrder>(`/rider/orders/${id}/accept`, {
          method: "POST",
          idempotencyKey: newIdempotencyKey(),
        });
        const order = mapOrder(raw ?? {});
        localStore.set(AVAILABILITY_KEY, availabilityForStatus(order.status));
        return order;
      } catch (error) {
        if (!isMissingEndpoint(error)) throw error;
      }
      // A generic status PATCH cannot guarantee a single winning driver.
      throw new AppError("قبول الطلبات غير متاح على الخادم حاليًا؛ تواصل مع الدعم", "validation");
    },
    async reject(id: string, reason = "other") {
      try {
        await api(`/rider/orders/${id}/reject`, {
          method: "POST",
          idempotencyKey: newIdempotencyKey(),
          body: JSON.stringify({ reason }),
        });
      } catch (error) {
        if (!isMissingEndpoint(error)) throw error;
        throw new AppError("رفض العرض غير متاح على الخادم حاليًا؛ تقدر تقفل العرض من غير إلغاء الطلب", "validation");
      }
    },
    async setStatus(id: string, status: OrderStatus, location?: { lat: number; lng: number }) {
      // Retry settlement without replaying a terminal delivery transition.
      if (status === "delivered" && pendingCashConfirmation(id)) {
        await confirmCashCollection(id);
        const order = await ahoDataSource.orders.getById(id);
        clearLocalProgress(id);
        localStore.set(AVAILABILITY_KEY, availabilityForStatus(order.status));
        return order;
      }
      // v4: picked_up/delivered must reference a previously uploaded proof.
      const proofKind =
        status === "picked_up" ? ("pickup" as const) : status === "delivered" ? ("delivery" as const) : null;
      const proofPhotoId = proofKind ? getProofPhotoId(id, proofKind) : null;
      try {
        const raw = await api<RawOrder>(`/rider/orders/${id}/status`, {
          method: "PATCH",
          idempotencyKey: newIdempotencyKey(),
          body: JSON.stringify({
            status: BACKEND_STATUS[status],
            at: new Date().toISOString(),
            ...(location ? { location } : {}),
            ...(proofPhotoId ? { proofPhotoId } : {}),
          }),
        });
        const order = mapOrder(raw ?? {});
        if (status === "delivered" && order.paymentMethod === "cash") {
          await confirmCashCollection(id);
        }
        clearLocalProgress(id);
        localStore.set(
          AVAILABILITY_KEY,
          status === "delivered" || status === "cancelled"
            ? "online"
            : availabilityForStatus(status),
        );
        return order;
      } catch (error) {
        if (!isMissingEndpoint(error)) throw error;
      }

      // Terminal delivery must use the authoritative proof/settlement endpoint.
      if (status === "delivered") {
        throw new AppError("تأكيد التسليم غير متاح على الخادم؛ تواصل مع الدعم", "validation");
      }
      // v1 fallback: validate locally, map to the coarse backend status.
      const orders = await fetchOrders();
      const current = orders.find((order) => order.id === id);
      if (!current) throw new AppError("الطلب غير موجود", "validation");
      if (!canTransition(current.status, status))
        throw new AppError("لا يمكن تنفيذ هذه الخطوة من الحالة الحالية", "validation");

      const backendStatus = BACKEND_STATUS[status];
      const updated =
        backendStatus === BACKEND_STATUS[current.status]
          ? current
          : mapOrder(
              (await api<RawOrder>(`/rider/orders/${id}`, {
                method: "PATCH",
                body: JSON.stringify({ status: backendStatus }),
              })) ?? {},
            );

      const result = appendStatusEvent({ ...updated, status }, status);
      recordStatusEarnings(result, status);

      if (status === "cancelled") {
        clearLocalProgress(id);
        localStore.set(AVAILABILITY_KEY, "online");
      } else {
        setLocalProgress(id, status);
        localStore.set(AVAILABILITY_KEY, availabilityForStatus(status));
      }
      return result;
    },
    async cancel(id: string, reason?: string, reasonCode?: string) {
      const before = await ahoDataSource.orders.getById(id);
      const cashCollected = ["picked_up", "on_the_way", "arrived_customer"].includes(before.status);
      try {
        const raw = await api<RawOrder>(`/rider/orders/${id}/cancel`, {
          method: "POST",
          idempotencyKey: newIdempotencyKey(),
          body: JSON.stringify({ reasonCode: reasonCode ?? "other", reason, cashCollected }),
        });
        clearLocalProgress(id);
        localStore.set(AVAILABILITY_KEY, "online");
        return mapOrder(raw ?? {});
      } catch (error) {
        if (!isMissingEndpoint(error)) throw error;
      }
      const cancelled = await ahoDataSource.orders.setStatus(id, "cancelled");
      // Wallet impact depends on why the order was cancelled (client settlement).
      recordCancellation(cancelled, { reason, reasonCode, cashCollected });
      return cancelled;
    },
    async advanceStatus(id: string) {
      const current = await ahoDataSource.orders.getById(id);
      const next = nextStatus(current.status);
      if (!next) throw new AppError("الطلب في حالته النهائية", "validation");
      return ahoDataSource.orders.setStatus(id, next);
    },
    async listHistory(cursor = 0) {
      const canonical = await listCanonical("history", cursor);
      if (canonical) return canonical;
      const page = await listOrders("history", cursor);
      if (page) return page;
      const orders = await fetchOrders();
      return paginate(
        orders.filter((order) => order.status === "delivered" || order.status === "cancelled"),
        cursor,
      );
    },
  },

  earnings: {
    async getSummary(range: EarningsRange): Promise<EarningsSummary> {
      try {
        const raw = await api<Record<string, unknown>>(`/rider/earnings?range=${range}`);
        if (raw && typeof raw["total"] !== "undefined") {
          const series = Array.isArray(raw["series"])
            ? (raw["series"] as Record<string, unknown>[]).map((point) => ({
                label: String(point["label"] ?? ""),
                amount: fromPiasters(point["amount"]),
              }))
            : [];
          return {
            range,
            total: fromPiasters(raw["total"]),
            deliveries: Number(raw["deliveries"] ?? 0),
            tips: fromPiasters(raw["tips"]),
            bonus: fromPiasters(raw["bonus"]),
            base: fromPiasters(raw["base"]),
            series,
          };
        }
        // Integration summary shape: { today, week, month, pendingPayout }.
        if (raw && typeof raw[range] !== "undefined") {
          return {
            range,
            total: fromPiasters(raw[range]),
            deliveries: Number(raw["deliveries"] ?? 0),
            tips: 0,
            bonus: 0,
            base: fromPiasters(raw[range]),
            series: [],
          };
        }
      } catch (error) {
        if (!isMissingEndpoint(error)) throw error;
      }

      // v1 fallback: derive from delivered orders + the local ledger.
      const orders = (await fetchOrders()).filter(
        (order) => order.status === "delivered" && withinRange(order.createdAt, range),
      );
      const base = orders.reduce((total, order) => total + computeOrderEarnings(order).total, 0);
      const buckets = new Map<string, number>();
      for (const order of orders) {
        const label = new Date(order.createdAt).toLocaleDateString("ar-EG-u-nu-latn", {
          weekday: range === "today" ? undefined : "short",
          hour: range === "today" ? "2-digit" : undefined,
        });
        buckets.set(label, (buckets.get(label) ?? 0) + order.driverPayout);
      }
      return applyLedgerToSummary(
        {
          range,
          total: base,
          deliveries: orders.length,
          tips: 0,
          bonus: 0,
          base,
          series: [...buckets].map(([label, amount]) => ({ label, amount })),
        },
        range,
        orders.map((order) => order.id),
      );
    },
    async getWallet(): Promise<Wallet> {
      try {
        const raw = await api<Record<string, unknown>>("/rider/wallet");
        if (raw && typeof raw["balance"] !== "undefined") {
          const transactions: WalletTransaction[] = (
            Array.isArray(raw["transactions"]) ? (raw["transactions"] as Record<string, unknown>[]) : []
          ).map((item, index) => ({
            id: String(item["id"] ?? item["_id"] ?? `tx-${index}`),
            type: (item["type"] ?? "delivery") as WalletTransaction["type"],
            amount: fromPiasters(item["amount"]),
            createdAt: String(item["createdAt"] ?? new Date().toISOString()),
            description: String(item["description"] ?? ""),
          }));
          return {
            balance: fromPiasters(raw["balance"]),
            cashInHand: fromPiasters(raw["cashInHand"]),
            pendingWithdrawals: fromPiasters(raw["pendingWithdrawals"]),
            shiftFinance: mapShiftFinance(raw["shiftFinance"]),
            transactions,
          };
        }
      } catch (error) {
        if (!isMissingEndpoint(error)) throw error;
      }

      const delivered = (await fetchOrders()).filter((order) => order.status === "delivered");
      const transactions: WalletTransaction[] = delivered.map((order) => ({
        id: order.id,
        type: "delivery",
        amount: order.driverPayout,
        createdAt: order.createdAt,
        description: `توصيل الطلب ${order.code}`,
      }));
      return applyLedgerToWallet(
        {
          balance: sumPayouts(delivered),
          cashInHand: delivered
            .filter((order) => order.paymentMethod === "cash")
            .reduce((total, order) => total + order.total, 0),
          transactions,
        },
        delivered.map((order) => order.id),
      );
    },
    async listWithdrawals() {
      try {
        const raw = await api<unknown>("/rider/withdrawals");
        const page = readPage<Record<string, unknown>>(raw);
        if (page) return page.items.map(mapWithdrawal);
      } catch (error) {
        if (!isMissingEndpoint(error)) throw error;
      }
      return listWithdrawals();
    },
    async requestWithdrawal(input) {
      try {
        const raw = await api<Record<string, unknown>>("/rider/withdrawals", {
          method: "POST",
          reauth: true,
          idempotencyKey: newIdempotencyKey(),
          // Server keeps money in piasters.
          body: JSON.stringify({ ...input, amount: Math.round(input.amount * 100) }),
        });
        if (raw && (raw["id"] || raw["_id"])) return mapWithdrawal(raw);
        throw new AppError("السيرفر لم يؤكد طلب السحب؛ حاول مرة أخرى", "validation");
      } catch (error) {
        if (!isMissingEndpoint(error)) throw error;
        // Never keep a request only on the phone: the admin dashboard would never see it.
        throw new AppError("خدمة طلبات السحب بتتفعّل على السيرفر حاليًا؛ حاول بعد شوية", "validation");
      }
    },
  },

  notifications: {
    async list(cursor = 0): Promise<Page<AppNotification>> {
      try {
        const raw = await api<unknown>(`/rider/notifications?cursor=${cursor}&limit=20`);
        const page = readPage<Record<string, unknown>>(raw);
        if (page) {
          const items: AppNotification[] = page.items.map((item, index) => {
            const category = String(item["category"] ?? "system");
            return {
              id: String(item["id"] ?? item["_id"] ?? `${cursor}-${index}`),
              title: String(item["title"] ?? ""),
              body: String(item["body"] ?? ""),
              createdAt: String(item["createdAt"] ?? new Date().toISOString()),
              read: item["read"] === true,
              type: category.startsWith("order")
                ? "order"
                : category === "earnings"
                  ? "payout"
                  : "system",
              deepLink:
                typeof item["deepLink"] === "string" ? (item["deepLink"] as string) : undefined,
            };
          });
          return { items, nextCursor: page.nextCursor };
        }
      } catch (error) {
        if (!isMissingEndpoint(error)) throw error;
      }

      const orders = await fetchOrders();
      const items: AppNotification[] = orders.slice(0, 20).map((order) => ({
        id: `order-${order.id}`,
        title: `الطلب ${order.code}`,
        body: `حالة الطلب الحالية: ${order.status}`,
        createdAt: order.createdAt,
        read: order.status === "delivered" || order.status === "cancelled",
        type: "order",
        deepLink: `/orders/${order.id}`,
      }));
      return paginate(items, cursor);
    },
    async markAllRead() {
      await api("/rider/notifications/read-all", { method: "POST" }).catch((error) => {
        if (!isMissingEndpoint(error)) throw error;
      });
    },
  },
};

const SOCIAL_REGISTRATION_KEY = "driver.socialRegistration";

export type SocialSignInResult =
  | { kind: "session"; session: Session }
  | { kind: "needsRiderRegistration"; draft: SocialRegistrationDraft };

/** Pending Google/Apple sign-up: the base account is signed in but has no rider profile yet. */
export function getSocialRegistration(): SocialRegistrationDraft | null {
  const draft = localStore.get<SocialRegistrationDraft>(SOCIAL_REGISTRATION_KEY);
  if (!draft || !getTokens()?.accessToken) return null;
  return draft;
}

/** Leaves the half-finished Google/Apple sign-up without keeping its base-account session. */
export function cancelSocialRegistration() {
  localStore.remove(SOCIAL_REGISTRATION_KEY);
  clearTokens();
}

/**
 * Exchanges the Google/Apple proof with AHO (`POST /auth/oauth/:provider`, app "driver").
 * A rider account signs straight in; an account without a rider profile continues on
 * the driver sign-up screen with the base session kept for `/rider/register`.
 */
export async function socialSignIn(provider: SocialProvider, payload: OAuthPayload): Promise<SocialSignInResult> {
  let raw: unknown;
  try {
    raw = await api(`/auth/oauth/${provider}`, {
      method: "POST",
      body: JSON.stringify(oauthRequestBody(payload)),
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw new AppError(oauthErrorMessage(provider, error.serverCode, error.status, error.message), "auth");
    }
    throw error;
  }
  const parsed = parseOAuthResponse(raw);
  if (!parsed) throw new AppError("السيرفر مرجّعش بيانات الدخول — حاول تاني", "auth");
  setTokens(parsed.tokens);

  if (parsed.needsRiderRegistration) {
    const fallbackName = "fullName" in payload ? payload.fullName : undefined;
    const draft = registrationDraft(provider, parsed.user, fallbackName);
    localStore.set(SOCIAL_REGISTRATION_KEY, draft);
    return { kind: "needsRiderRegistration", draft };
  }

  const roleError = oauthRoleError(parsed.user);
  if (roleError) {
    clearTokens();
    throw new AppError(roleError, "auth");
  }
  let user: RawUser;
  try {
    user = (parsed.user as RawUser | undefined) ?? (await currentUser());
  } catch (error) {
    clearTokens();
    throw error;
  }
  const lateRoleError = oauthRoleError(user as OAuthUser);
  if (lateRoleError) {
    clearTokens();
    throw new AppError(lateRoleError, "auth");
  }
  localStore.remove(SOCIAL_REGISTRATION_KEY);
  const token = parsed.tokens.accessToken ?? "cookie-session";
  secureStorage.setToken(token);
  localStore.remove("driver.useMockData");
  return { kind: "session", session: { token, driver: mapDriver(user, getAvailability()) } };
}

/**
 * Finishes a Google/Apple sign-up: saves the mobile number on the base account
 * (`PATCH /auth/me`), then runs the same rider step as the email sign-up.
 */
export async function completeSocialRiderRegistration(input: {
  fullName: string;
  phone: string;
  nationalId: string;
  city: string;
  vehicle: string;
  center?: string;
}): Promise<Session> {
  if (!getSocialRegistration()) {
    throw new AppError("انتهت جلسة الدخول بجوجل/Apple. ارجع لشاشة الدخول وحاول تاني.", "auth");
  }
  const phone = normalizeDigits(input.phone).replace(/[\s()-]/g, "");
  await api("/auth/me", {
    method: "PATCH",
    body: JSON.stringify({ phone }),
  });
  const session = await upgradeToRider(input);
  localStore.remove(SOCIAL_REGISTRATION_KEY);
  return session;
}
