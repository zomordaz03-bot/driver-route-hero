import { createFileRoute } from "@tanstack/react-router";

// Same-origin proxy to the AHO backend (shared with the customer app "aho5").
const UPSTREAM = "https://www.aho-eg.com/api";

// Only the backend areas the driver app actually uses can be reached through this proxy.
const ALLOWED_PREFIXES = [
  "auth/", "rider/", "rider-summary", "orders", "config/rider", "config/map-token",
  "zones", "hubs", "earnings", "notifications", "support", "wallet",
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

async function handle({ request, params }: { request: Request; params: { _splat?: string } }) {
  const rest = params._splat ?? "";
  if (!isAllowedProxyPath(rest)) {
    return new Response(JSON.stringify({ message: "Not found" }), { status: 404, headers: { "content-type": "application/json" } });
  }
  const method0 = request.method.toUpperCase();
  // Anything that changes data (outside sign-in itself) needs the caller's own credentials.
  if (method0 !== "GET" && method0 !== "HEAD" && !rest.startsWith("auth/")) {
    const auth = request.headers.get("authorization") ?? "";
    const hasBearer = /^Bearer\s+\S{16,}$/i.test(auth);
    const hasCookie = (request.headers.get("cookie") ?? "").length > 0;
    if (!hasBearer && !hasCookie) {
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
