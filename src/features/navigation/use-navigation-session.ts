import { useCallback, useEffect, useState } from "react";
import { useSession } from "@/features/session/session-context";
import { localStore } from "@/lib/storage";
import { haversineKm } from "./geo";
import type { GeoPoint } from "@/data/types";

const NAV_KEY = "driver.navigation";

type NavState = { orderId: string; startedAt: number } | null;

/**
 * Tracks whether the driver is actively navigating an order and keeps the
 * driver availability in sync (on_delivery while navigating, online after).
 */
export function useNavigationSession(orderId: string) {
  const { driver, setAvailability } = useSession();
  const [nav, setNav] = useState<NavState>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setNav(localStore.get<NavState>(NAV_KEY) ?? null);
    setHydrated(true);
  }, []);

  const active = hydrated && nav?.orderId === orderId;

  const start = useCallback(async () => {
    const next: NavState = { orderId, startedAt: Date.now() };
    localStore.set(NAV_KEY, next);
    setNav(next);
    if (driver && driver.availability !== "on_delivery") {
      await setAvailability("on_delivery").catch(() => undefined);
    }
  }, [orderId, driver, setAvailability]);

  const stop = useCallback(async () => {
    localStore.remove(NAV_KEY);
    setNav(null);
    if (driver && driver.availability === "on_delivery") {
      await setAvailability("online").catch(() => undefined);
    }
  }, [driver, setAvailability]);

  return { active, hydrated, startedAt: nav?.startedAt ?? null, start, stop };
}

/** Rounds a live GPS point so route recalculation only fires on real movement. */
export function useCoarsePoint(point: GeoPoint | null, thresholdKm = 0.06) {
  const [coarse, setCoarse] = useState<GeoPoint | null>(null);

  useEffect(() => {
    if (!point) return;
    setCoarse((prev) => (prev && haversineKm(prev, point) < thresholdKm ? prev : point));
  }, [point, thresholdKm]);

  return coarse;
}
