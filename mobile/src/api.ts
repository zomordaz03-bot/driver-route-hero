// Rider Kit: same live AHO backend and contracts as the web/Capacitor driver app.
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";

const API_BASE: string =
  (Constants.expoConfig?.extra as { apiBase?: string } | undefined)?.apiBase ??
  "https://aho-psi.vercel.app/api";
const TOKEN_KEY = "aho.driver.token";
const RIDER_ROLES = ["rider", "driver", "courier"];

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

export const getToken = () => SecureStore.getItemAsync(TOKEN_KEY);
export const clearToken = () => SecureStore.deleteItemAsync(TOKEN_KEY);

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Client": "mobile",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  const text = await res.text();
  const body = text ? safeJson(text) : null;
  if (!res.ok) {
    const err = (body as { error?: { message?: string; code?: string }; message?: string } | null) ?? {};
    throw new ApiError(err.error?.message ?? err.message ?? `HTTP ${res.status}`, res.status, err.error?.code);
  }
  const data = body as { data?: T } | T;
  return (data && typeof data === "object" && "data" in data ? data.data : data) as T;
}

function safeJson(t: string): unknown {
  try { return JSON.parse(t); } catch { return t; }
}

type AuthResponse = {
  accessToken?: string;
  tokens?: { accessToken?: string };
  user?: { role?: string; name?: string; email?: string };
};

/** Email + password login using the mobile bearer flow. Customers are rejected. */
export async function login(email: string, password: string) {
  const r = await api<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: email.trim().toLowerCase(), password, client: "mobile" }),
  });
  const token = r.tokens?.accessToken ?? r.accessToken;
  if (!token) throw new ApiError("لم يرجع السيرفر جلسة دخول صالحة.", 500);
  const role = r.user?.role?.toLowerCase();
  if (role && !RIDER_ROLES.includes(role)) {
    throw new ApiError("هذا البريد مسجّل كحساب عميل وليس مندوبًا.", 403, "NOT_RIDER");
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  return r.user;
}

export async function logout() {
  try { await api("/auth/logout", { method: "POST" }); } catch { /* ignore */ }
  await clearToken();
}

export type Order = {
  id: string;
  code?: string;
  status?: string;
  fee?: number;
  total?: number;
  paymentMethod?: string;
  pickup?: { name?: string; address?: string };
  dropoff?: { name?: string; address?: string };
  distanceKm?: number;
};

const list = (x: unknown): Order[] =>
  Array.isArray(x) ? x : ((x as { items?: Order[]; orders?: Order[] })?.items ?? (x as { orders?: Order[] })?.orders ?? []);

export const availableOrders = async () => list(await api("/rider/orders/available"));
export const activeOrders = async () => list(await api("/rider/orders/active"));
export const acceptOrder = (id: string) =>
  api<Order>(`/rider/orders/${id}/accept`, { method: "POST", headers: { "Idempotency-Key": `accept-${id}` } });
export const rejectOrder = (id: string) => api(`/rider/orders/${id}/reject`, { method: "POST" });
export const setAvailability = (online: boolean) =>
  api("/rider/availability", { method: "POST", body: JSON.stringify({ available: online }) });
export const sendLocation = (lat: number, lng: number, orderId?: string) =>
  api("/rider/location", {
    method: "POST",
    body: JSON.stringify({ points: [{ lat, lng, at: new Date().toISOString(), orderId }] }),
  }).catch(() => undefined);
