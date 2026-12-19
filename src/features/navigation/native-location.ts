import { z } from "zod";

/**
 * Body the native tracking service posts for each fix (the plugin's Location
 * shape). It is mapped to the same /rider/location contract the app itself
 * uses, so the customer map and the dashboard read one feed.
 */
const NativeLocation = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(100_000).nullish(),
  bearing: z.number().min(0).max(360).nullish(),
  speed: z.number().min(0).max(120).nullish(),
  time: z.number().positive().nullish(),
});

const ORDER_ID = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_AGE_MS = 10 * 60_000;

export type NativeLeg = "pickup" | "dropoff";

export function nativeLocationBody(
  raw: unknown,
  meta: { orderId?: string | null; leg?: string | null; now?: number },
) {
  const parsed = NativeLocation.safeParse(raw);
  if (!parsed.success) return null;
  const fix = parsed.data;
  // (0,0) is what a device reports before it has any position.
  if (fix.latitude === 0 && fix.longitude === 0) return null;
  const now = meta.now ?? Date.now();
  // The server drops points older than 10 minutes; a clock far ahead is not trusted either.
  const time = typeof fix.time === "number" && fix.time <= now + 60_000 ? fix.time : now;
  if (now - time > MAX_AGE_MS) return null;
  const recordedAt = new Date(time).toISOString();
  const orderId = meta.orderId && ORDER_ID.test(meta.orderId) ? meta.orderId : null;
  const leg = meta.leg === "pickup" ? "to_pickup" : meta.leg === "dropoff" ? "to_customer" : null;
  return {
    recordedAt,
    orderId,
    body: {
      ...(orderId ? { orderId } : {}),
      points: [{
        lat: fix.latitude,
        lng: fix.longitude,
        ...(typeof fix.accuracy === "number" ? { accuracy: fix.accuracy } : {}),
        ...(typeof fix.bearing === "number" ? { heading: fix.bearing } : {}),
        ...(typeof fix.speed === "number" ? { speed: fix.speed } : {}),
        recordedAt,
      }],
      ...(leg ? { leg } : {}),
    },
  };
}
