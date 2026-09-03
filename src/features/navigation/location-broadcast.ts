import { useEffect, useRef } from "react";
import { locationThrottleSeconds, sendLocation, sendLocationBatch } from "@/data/api/rider-api";
import { localStore } from "@/lib/storage";
import { haversineKm } from "./geo";
import { isDemoMode } from "@/features/demo/demo-account";
import type { GeoPoint } from "@/data/types";

/**
 * Live driver location broadcast — the feed the customer app renders on its
 * tracking map. Contract mirrors the shared integration kit:
 *  - one ping every ~6s or 25m of movement (anything denser just burns battery)
 *  - failed pings are queued offline and flushed as a batch when the net returns
 */

const QUEUE_KEY = "driver.location.queue";
/** v4: the backend may raise the cadence remotely via `throttleSeconds`. */
const minIntervalMs = () => Math.max(6_000, locationThrottleSeconds() * 1000);
const MIN_DISTANCE_KM = 0.025;
const MAX_QUEUE = 120;

type QueuedPing = {
  lat: number;
  lng: number;
  orderId?: string;
  heading?: number;
  speed?: number;
  accuracy?: number;
  etaMinutes?: number;
  distanceKm?: number;
  leg?: "pickup" | "dropoff";
  at: string;
};

function readQueue(): QueuedPing[] {
  return localStore.get<QueuedPing[]>(QUEUE_KEY) ?? [];
}

function writeQueue(points: QueuedPing[]) {
  if (points.length === 0) localStore.remove(QUEUE_KEY);
  else localStore.set(QUEUE_KEY, points.slice(-MAX_QUEUE));
}

/** Sends everything buffered during an offline window, oldest first. */
export async function flushLocationQueue(): Promise<void> {
  if (isDemoMode()) return;
  const queue = readQueue();
  if (queue.length === 0) return;
  const ok = await sendLocationBatch(queue);
  if (ok) writeQueue([]);
}

export async function publishLocation(ping: QueuedPing): Promise<void> {
  // Demo accounts have no backend session — never spam the API with 401s.
  if (isDemoMode()) return;
  const ok = await sendLocation(ping);
  if (ok) {
    void flushLocationQueue();
    return;
  }
  writeQueue([...readQueue(), ping]);
}

/**
 * Streams the driver position to the backend while a delivery is in progress.
 * Enable it only when navigating so idle drivers never ping.
 */
export function useLocationBroadcast(
  orderId: string | undefined,
  position: GeoPoint | null,
  options: {
    enabled: boolean;
    heading?: number | null;
    accuracy?: number | null;
    etaMinutes?: number | null;
    distanceKm?: number | null;
    leg?: "pickup" | "dropoff";
  },
) {
  const lastSent = useRef<{ point: GeoPoint; at: number } | null>(null);

  useEffect(() => {
    if (!options.enabled || !position) return;
    const now = Date.now();
    const previous = lastSent.current;
    const movedEnough = !previous || haversineKm(previous.point, position) >= MIN_DISTANCE_KM;
    const waitedEnough = !previous || now - previous.at >= minIntervalMs();
    if (previous && !(movedEnough || waitedEnough)) return;
    if (previous && now - previous.at < minIntervalMs()) return;

    lastSent.current = { point: position, at: now };
    void publishLocation({
      lat: position.lat,
      lng: position.lng,
      ...(orderId ? { orderId } : {}),
      ...(typeof options.heading === "number" ? { heading: options.heading } : {}),
      ...(typeof options.accuracy === "number" ? { accuracy: options.accuracy } : {}),
      ...(typeof options.etaMinutes === "number" ? { etaMinutes: options.etaMinutes } : {}),
      ...(typeof options.distanceKm === "number" ? { distanceKm: options.distanceKm } : {}),
      ...(options.leg ? { leg: options.leg } : {}),
      at: new Date(now).toISOString(),
    });
  }, [
    position,
    options.enabled,
    options.heading,
    options.accuracy,
    options.etaMinutes,
    options.distanceKm,
    options.leg,
    orderId,
  ]);

  // Drain whatever piled up while the connection was down.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOnline = () => void flushLocationQueue();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);
}
