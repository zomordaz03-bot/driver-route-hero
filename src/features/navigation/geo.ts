import { useEffect, useState } from "react";
import type { GeoPoint } from "@/data/types";

/** Browser-safe geo helpers shared by the route page and the lazy map component. */

export type RoutePath = {
  points: GeoPoint[];
  distanceKm: number;
  durationMinutes: number;
  source: "osrm" | "straight";
};

export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function isValidPoint(point: GeoPoint | undefined | null): point is GeoPoint {
  return (
    !!point &&
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    (point.lat !== 0 || point.lng !== 0)
  );
}

/** Fetches a real driving route; falls back to a straight line when unavailable. */
export async function fetchRoute(waypoints: GeoPoint[], signal?: AbortSignal): Promise<RoutePath> {
  const straight: RoutePath = {
    points: waypoints,
    distanceKm: waypoints.slice(1).reduce((sum, point, index) => {
      const previous = waypoints[index];
      return previous ? sum + haversineKm(previous, point) : sum;
    }, 0),
    durationMinutes: 0,
    source: "straight",
  };
  straight.durationMinutes = Math.max(5, Math.round(straight.distanceKm * 3));
  if (waypoints.length < 2) return straight;

  try {
    const coords = waypoints.map((p) => `${p.lng},${p.lat}`).join(";");
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`,
      { signal: signal ?? null },
    );
    if (!res.ok) return straight;
    const body = (await res.json()) as {
      routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[];
    };
    const route = body.routes?.[0];
    if (!route) return straight;
    return {
      points: route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
      distanceKm: route.distance / 1000,
      durationMinutes: Math.round(route.duration / 60),
      source: "osrm",
    };
  } catch {
    return straight;
  }
}

export type DriverLocationState = {
  position: GeoPoint | null;
  accuracy: number | null;
  heading: number | null;
  error: string | null;
  supported: boolean;
};

/** Live GPS position of the driver, updated while the screen is mounted. */
export function useDriverLocation(enabled = true): DriverLocationState {
  const [state, setState] = useState<DriverLocationState>({
    position: null,
    accuracy: null,
    heading: null,
    error: null,
    supported: true,
  });

  useEffect(() => {
    if (!enabled) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setState((prev) => ({ ...prev, supported: false, error: "الجهاز لا يدعم تحديد الموقع" }));
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (pos) =>
        setState({
          position: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          accuracy: pos.coords.accuracy,
          heading: pos.coords.heading,
          error: null,
          supported: true,
        }),
      (err) =>
        setState((prev) => ({
          ...prev,
          error:
            err.code === err.PERMISSION_DENIED
              ? "تم رفض إذن الموقع — فعّله من إعدادات المتصفح"
              : "تعذّر تحديد موقعك الحالي",
        })),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [enabled]);

  return state;
}
