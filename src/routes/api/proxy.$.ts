import { createFileRoute } from "@tanstack/react-router";

// Same-origin proxy to the AHO backend (shared with the customer app "aho5").
const UPSTREAM = "https://aho-psi.vercel.app/api";

async function handle({ request, params }: { request: Request; params: { _splat?: string } }) {
  const rest = params._splat ?? "";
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
