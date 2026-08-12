import { AppError } from "./client";
import { localStore, secureStorage } from "@/lib/storage";

/**
 * HTTP client for the shared AHO backend (same backend as the customer app).
 * Everything goes through the same-origin proxy so cookies/auth survive.
 */
const BASE_URL = "/api/proxy";
const TOKENS_KEY = "driver.auth.tokens";

export type AuthTokens = { accessToken?: string; refreshToken?: string };
type Envelope<T> = { ok?: boolean; data?: T; message?: string };

export function getTokens(): AuthTokens | null {
  return localStore.get<AuthTokens>(TOKENS_KEY);
}

export function setTokens(tokens: AuthTokens) {
  if (!tokens.accessToken && !tokens.refreshToken) return;
  localStore.set(TOKENS_KEY, tokens);
  if (tokens.accessToken) secureStorage.setToken(tokens.accessToken);
}

export function clearTokens() {
  localStore.remove(TOKENS_KEY);
  secureStorage.clearToken();
}

function buildHeaders(init: RequestInit) {
  const headers = new Headers({ "Content-Type": "application/json", Accept: "application/json" });
  new Headers(init.headers ?? {}).forEach((value, key) => headers.set(key, value));
  const token = getTokens()?.accessToken;
  if (token && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);
  return headers;
}

async function refresh(): Promise<boolean> {
  const refreshToken = getTokens()?.refreshToken;
  if (!refreshToken) return false;
  const res = await fetch(`${BASE_URL}/auth/refresh`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) {
    clearTokens();
    return false;
  }
  const body = (await res.json().catch(() => null)) as Envelope<AuthTokens> | null;
  if (body?.data?.accessToken) {
    setTokens(body.data);
    return true;
  }
  return false;
}

export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const run = () =>
    fetch(`${BASE_URL}${path}`, { ...init, credentials: "include", headers: buildHeaders(init) });

  let res: Response;
  try {
    res = await run();
  } catch {
    throw new AppError("تعذّر الاتصال بالخادم، تحقّق من الإنترنت", "network");
  }

  if (res.status === 401 && !path.startsWith("/auth/refresh")) {
    if (await refresh()) res = await run();
  }

  let body: Envelope<T> | null = null;
  try {
    body = (await res.json()) as Envelope<T>;
  } catch {
    /* empty body */
  }

  if (!res.ok) {
    const code = res.status === 401 || res.status === 403 ? "auth" : "unknown";
    throw new AppError(body?.message || `فشل الاتصال بالخادم (${res.status})`, code);
  }

  return (body?.data ?? (body as unknown)) as T;
}
