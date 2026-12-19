// Receives position fixes from the native tracking service while the driver has
// the app in the background (for example inside Google Maps). The service cannot
// run the app's own client, so this route maps each fix to the AHO rider location
// contract and forwards it with the driver's own bearer. AHO authenticates the
// driver; nothing is stored or logged here and no account data is returned.
import { createFileRoute } from "@tanstack/react-router";
import { nativeLocationBody } from "@/features/navigation/native-location";

const UPSTREAM = "https://www.aho-eg.com/api/rider/location";
const MAX_BODY = 4 * 1024;

const reply = (status: number, code?: string) =>
  new Response(JSON.stringify(code ? { ok: false, code } : { ok: true }), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export const Route = createFileRoute("/api/rider-location")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        if (!/^Bearer\s+\S{16,}$/i.test(auth)) return reply(401, "UNAUTHORIZED");
        const text = await request.text();
        if (text.length > MAX_BODY) return reply(413, "BODY_TOO_LARGE");
        let raw: unknown;
        try { raw = JSON.parse(text); } catch { return reply(400, "INVALID_BODY"); }
        const mapped = nativeLocationBody(raw, {
          orderId: request.headers.get("x-order-id"),
          leg: request.headers.get("x-order-leg"),
        });
        if (!mapped) return reply(422, "INVALID_LOCATION");
        const headers = new Headers({ "content-type": "application/json", accept: "application/json", authorization: auth });
        if (mapped.orderId) headers.set("idempotency-key", `loc-${mapped.orderId}-${mapped.recordedAt}`);
        try {
          const upstream = await fetch(UPSTREAM, { method: "POST", headers, body: JSON.stringify(mapped.body), redirect: "manual" });
          return reply(upstream.ok ? 202 : upstream.status >= 300 && upstream.status < 400 ? 502 : upstream.status, upstream.ok ? undefined : "UPSTREAM_REJECTED");
        } catch {
          return reply(502, "UPSTREAM_UNAVAILABLE");
        }
      },
    },
  },
});
