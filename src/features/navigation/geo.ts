import { useEffect, useState } from "react";
import type { GeoPoint } from "@/data/types";
import { computeRoute } from "./route.functions";
import { api, getTokens } from "@/data/api/http";

/** Browser-safe geo helpers shared by the route page and the lazy map component. */

export type RoutePath = {
  points: GeoPoint[];
  distanceKm: number;
  durationMinutes: number;
  source: "mapbox" | "google" | "osrm" | "straight";
  /** Arabic note shown when the premium routing provider is unavailable. */
  notice?: string;
};

const FALLBACK_NOTICE = "مزوّد المسارات الأساسي غير متاح — الملاحة تعمل بمزوّد بديل";
const OFFLINE_NOTICE = "تعذّر حساب المسار الآن — يتم عرض خط مباشر تقريبي";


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

/** Decodes an encoded polyline (precision 6, as returned by the v4 proxy). */
export function decodePolyline(encoded: string, precision = 6): GeoPoint[] {
  const factor = 10 ** precision;
  const points: GeoPoint[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    for (const which of ["lat", "lng"] as const) {
      let shift = 0;
      let result = 0;
      let byte: number;
      do {
        byte = encoded.charCodeAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20 && index < encoded.length);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === "lat") lat += delta;
      else lng += delta;
    }
    points.push({ lat: lat / factor, lng: lng / factor });
  }
  return points;
}

/**
 * handover v4 (2026-09-03): the backend owns the routing credentials.
 * POST /routing/directions proxies Mapbox (then OSRM) and answers polyline6.
 */
async function fetchBackendRoute(waypoints: GeoPoint[]): Promise<RoutePath | null> {
  try {
    const raw = await api<Record<string, unknown>>("/routing/directions", {
      method: "POST",
      body: JSON.stringify({
        profile: "driving",
        coordinates: waypoints.map((p) => [p.lng, p.lat]),
      }),
    });
    const geometry = typeof raw?.["geometry"] === "string" ? (raw["geometry"] as string) : "";
    if (!geometry) return null;
    const points = decodePolyline(geometry);
    if (points.length < 2) return null;
    const provider = raw["provider"] === "mapbox" ? "mapbox" : "osrm";
    return {
      points,
      distanceKm: Number(raw["distanceMeters"] ?? 0) / 1000,
      durationMinutes: Math.round(Number(raw["durationSeconds"] ?? 0) / 60),
      source: provider,
      ...(provider === "osrm" ? { notice: FALLBACK_NOTICE } : {}),
    };
  } catch {
    return null;
  }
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
  straight.notice = OFFLINE_NOTICE;
  if (waypoints.length < 2) return straight;

  // 1) Backend routing proxy (Mapbox → OSRM, credentials stay server-side).
  const backend = await fetchBackendRoute(waypoints);
  if (backend) return backend;

  // 2) Google Routes (server-side, only when a key/connection exists).
  try {
    const token = getTokens()?.accessToken;
    const headers = new Headers();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const google = await computeRoute({ data: { waypoints }, headers });
    if (google.available) {
      return {
        points: google.points,
        distanceKm: google.distanceKm,
        durationMinutes: google.durationMinutes,
        source: "mapbox",
      };
    }
  } catch {
    // ignore and fall through to the open provider
  }

  // 2) Open routing fallback — keeps navigation usable without any key.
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
      notice: FALLBACK_NOTICE,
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

export type LocationMode = "precise" | "economy";

/**
 * Live GPS position of the driver.
 * `precise` is used during active navigation; `economy` keeps the radio mostly
 * idle by accepting cached fixes, which is far kinder to the battery.
 */
export function useDriverLocation(enabled = true, mode: LocationMode = "precise"): DriverLocationState {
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
      mode === "precise"
        ? { enableHighAccuracy: true, maximumAge: 5_000, timeout: 15_000 }
        : { enableHighAccuracy: false, maximumAge: 60_000, timeout: 30_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [enabled, mode]);

  return state;
}

export type LocationPermission = "granted" | "denied" | "prompt" | "unknown";

/** Reads (and watches) the browser geolocation permission state. */
export function useLocationPermission(): LocationPermission {
  const [permission, setPermission] = useState<LocationPermission>("unknown");

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return;
    let status: PermissionStatus | null = null;
    const onChange = () => setPermission((status?.state as LocationPermission) ?? "unknown");
    void navigator.permissions
      .query({ name: "geolocation" as PermissionName })
      .then((result) => {
        status = result;
        onChange();
        result.addEventListener("change", onChange);
      })
      .catch(() => undefined);
    return () => status?.removeEventListener("change", onChange);
  }, []);

  return permission;
}

/** One-shot request used to trigger the browser permission prompt. */
export async function requestLocationPermission(): Promise<GeoPoint | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return null;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  });
}
