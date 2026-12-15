import { isReviewEmail } from "@/lib/review-email";
import { createFileRoute } from "@tanstack/react-router";

// Same-origin proxy to the AHO backend (shared with the customer app "aho5").
const UPSTREAM = "https://www.aho-eg.com/api";

// Only the backend areas the driver app actually uses can be reached through this proxy.
const ALLOWED_PREFIXES = [
  "auth/", "rider/", "rider-summary", "orders", "config/rider", "config/map-token",
  "zones", "hubs", "earnings", "notifications", "support", "wallet",
  "admin/riders", "push/public-key",
] as const;

export function isAllowedProxyPath(rest: string): boolean {
  if (!rest || rest.length > 300) return false;
  let decoded: string;
  try { decoded = decodeURIComponent(rest); } catch { return false; }
  if (!/^[A-Za-z0-9/_\-.]+$/.test(decoded)) return false;
  if (decoded.split("/").some((seg) => seg === "." || seg === ".." || seg === "")) return false;
  return ALLOWED_PREFIXES.some((p) =>
    p.endsWith("/") ? decoded.startsWith(p) : decoded === p || decoded.startsWith(`${p}/`),
  );
}

const PUBLIC_GET_PREFIXES = ["zones", "hubs", "config/rider", "config/map-token"] as const;

export function isPublicProxyRequest(method: string, rest: string): boolean {
  if (rest.startsWith("auth/")) return true;
  if (method !== "GET" && method !== "HEAD") return false;
  return PUBLIC_GET_PREFIXES.some((p) => rest === p || rest.startsWith(`${p}/`));
}

// Short-lived cache of credentials the backend confirmed as a real rider session.
const verified = new Map<string, number>();
const VERIFY_TTL_MS = 60_000;

async function credentialKey(auth: string, cookie: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${auth}\n${cookie}`));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyRiderSession(request: Request): Promise<boolean> {
  const auth = request.headers.get("authorization") ?? "";
  const cookie = request.headers.get("cookie") ?? "";
  const hasBearer = /^Bearer\s+\S{16,}$/i.test(auth);
  if (!hasBearer && !cookie) return false;
  const key = await credentialKey(hasBearer ? auth : "", cookie);
  const now = Date.now();
  const until = verified.get(key);
  if (until && until > now) return true;
  const headers = new Headers({ accept: "application/json" });
  if (hasBearer) headers.set("authorization", auth);
  if (cookie) headers.set("cookie", cookie);
  try {
    const res = await fetch(`${UPSTREAM}/rider/me`, { headers, redirect: "manual" });
    if (!res.ok) return false;
    if (verified.size > 5000) verified.clear();
    verified.set(key, now + VERIFY_TTL_MS);
    return true;
  } catch {
    return false;
  }
}

async function handle({ request, params }: { request: Request; params: { _splat?: string } }) {
  const rest = params._splat ?? "";
  if (!isAllowedProxyPath(rest)) {
    return new Response(JSON.stringify({ message: "Not found", code: "PROXY_PATH_BLOCKED" }), { status: 404, headers: { "content-type": "application/json" } });
  }
  const method0 = request.method.toUpperCase();
  // Sign-in/registration and public reference lists stay open; everything else needs a verified rider session.
  if (!isPublicProxyRequest(method0, rest)) {
    const session = await verifyRiderSession(request);
    if (!session) {
      return new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401, headers: { "content-type": "application/json" } });
    }
  }
  const url = new URL(request.url);
  const target = `${UPSTREAM}/${rest}${url.search}`;

  const headers = new Headers();
  for (const key of [
    "content-type",
    "accept",
    "cookie",
    "authorization",
    "idempotency-key",
    "x-reauth-token",
  ]) {
    const value = request.headers.get(key);
    if (value) headers.set(key, value);
  }

  const method = request.method.toUpperCase();
  const init: RequestInit = { method, headers, redirect: "manual" };
  if (method !== "GET" && method !== "HEAD") {
    init.body = await request.arrayBuffer();
    if (["auth/request-otp", "auth/register", "auth/forgot-password", "auth/reset-password"].includes(decodeURIComponent(rest))) {
      let payload;
      try {
        payload = JSON.parse(new TextDecoder().decode(init.body));
      } catch {
        return Response.json({ ok: false, code: "INVALID_BODY" }, { status: 400 });
      }
      if (isReviewEmail(payload?.email)) {
        return Response.json({ ok: false, message: "تغيير كلمة المرور غير متاح لهذا الحساب" }, { status: 403 });
      }
    }
  }

  const upstream = await fetch(target, init);

  const outHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    const k = key.toLowerCase();
    if (k === "content-encoding" || k === "content-length" || k === "transfer-encoding") return;
    if (k === "set-cookie") {
      outHeaders.append("set-cookie", value.replace(/;\s*Domain=[^;]+/gi, ""));
      return;
    }
    outHeaders.set(key, value);
  });

  // Never buffer SSE responses.
  if ((upstream.headers.get("content-type") ?? "").includes("text/event-stream")) {
    outHeaders.set("cache-control", "no-cache, no-transform");
    outHeaders.set("x-accel-buffering", "no");
  }

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: outHeaders,
  });
}

export const Route = createFileRoute("/api/proxy/$")({
  server: {
    handlers: {
      GET: handle,
      POST: handle,
      PUT: handle,
      PATCH: handle,
      DELETE: handle,
    },
  },
});
