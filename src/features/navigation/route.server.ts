import type { GeoPoint } from "@/data/types";
import { routeInputSchema } from "./route-input";

export type ServerRouteResult =
  | { available: false; reason: "no_key" | "error" | "unauthorized" }
  | { available: true; points: GeoPoint[]; distanceKm: number; durationMinutes: number };

/** Verify the live AHO rider session before either metered provider is called. */
export async function computeAuthenticatedRoute(request: Request, input: unknown): Promise<ServerRouteResult> {
  const { waypoints } = routeInputSchema.parse(input);
  const authorization = request.headers.get("authorization") ?? "";
  const cookie = request.headers.get("cookie") ?? "";
  const hasBearer = /^Bearer\s+\S{16,}$/i.test(authorization);
  if (!hasBearer && !cookie) return { available: false, reason: "unauthorized" };

  const headers = new Headers({ accept: "application/json" });
  if (hasBearer) headers.set("authorization", authorization);
  if (cookie) headers.set("cookie", cookie);
  try {
    const session = await fetch("https://www.aho-eg.com/api/rider/me", {
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
    // /rider/me is the upstream's rider-only authentication boundary.
    if (!session.ok) return { available: false, reason: "unauthorized" };
    const profile: unknown = await session.json();
    if (!profile || typeof profile !== "object" || ("ok" in profile && profile.ok === false)) {
      return { available: false, reason: "unauthorized" };
    }
  } catch {
    // Fail closed on an unavailable session service; never delete local credentials.
    return { available: false, reason: "unauthorized" };
  }

  // Google is the primary provider; Mapbox stays as the fallback.
  const google = await computeGoogleRoute(waypoints);
  if (google.available) return google;
  return computeMapboxRoute(waypoints);
}

/** Decodes a Google encoded polyline into lat/lng points. */
export function decodePolyline(encoded: string): GeoPoint[] {
  const points: GeoPoint[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}

type RoutesResponse = {
  routes?: { distanceMeters?: number; duration?: string; polyline?: { encodedPolyline?: string } }[];
};

function waypoint(point: GeoPoint) {
  return { location: { latLng: { latitude: point.lat, longitude: point.lng } } };
}

/**
 * Calls Google Routes either through the connector gateway
 * (when the Google Maps connector is linked) or with a plain
 * GOOGLE_API_KEY secret. Returns `available: false` when neither exists.
 */
export async function computeGoogleRoute(waypoints: GeoPoint[]): Promise<ServerRouteResult> {
  // Prefer the owner's own Google connection, then the managed one.
  const gatewayKey = process.env["GOOGLE_MAPS_API_KEY_1"] || process.env["GOOGLE_MAPS_API_KEY"];
  const gatewayAuthKey = process.env["LOVABLE_API_KEY"];
  const directKey = process.env["GOOGLE_API_KEY"] || process.env["GOOGLE_ROUTES_API_KEY"] || process.env["GOOGLE_MAPS_SERVER_KEY"];

  const useGateway = Boolean(gatewayKey && gatewayAuthKey);
  if (!useGateway && !directKey) return { available: false, reason: "no_key" };

  const origin = waypoints[0];
  const destination = waypoints[waypoints.length - 1];
  if (!origin || !destination) return { available: false, reason: "no_key" };

  const url = useGateway
    ? "https://connector-gateway.lovable.dev/google_maps/routes/directions/v2:computeRoutes"
    : `https://routes.googleapis.com/directions/v2:computeRoutes?key=${directKey}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline",
  };
  if (useGateway) {
    headers["Authorization"] = `Bearer ${gatewayAuthKey}`;
    headers["X-Connection-Api-Key"] = gatewayKey as string;
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        origin: waypoint(origin),
        destination: waypoint(destination),
        intermediates: waypoints.slice(1, -1).map(waypoint),
        travelMode: "TWO_WHEELER",
        routingPreference: "TRAFFIC_AWARE",
        polylineEncoding: "ENCODED_POLYLINE",
      }),
    });
    if (!response.ok) {
      console.error(`Google Routes failed [${response.status}]: ${await response.text()}`);
      return { available: false, reason: "error" };
    }
    const body = (await response.json()) as RoutesResponse;
    const route = body.routes?.[0];
    const encoded = route?.polyline?.encodedPolyline;
    if (!route || !encoded) return { available: false, reason: "error" };
    const seconds = Number.parseInt(route.duration?.replace("s", "") ?? "0", 10);
    return {
      available: true,
      points: decodePolyline(encoded),
      distanceKm: (route.distanceMeters ?? 0) / 1000,
      durationMinutes: Math.max(1, Math.round(seconds / 60)),
    };
  } catch (error) {
    console.error("Google Routes request error", error);
    return { available: false, reason: "error" };
  }
}

/**
 * Mapbox Directions — primary provider.
 * Prefers the linked Mapbox connection through the connector gateway, and
 * falls back to a plain MAPBOX_ACCESS_TOKEN secret for older deployments.
 * Traffic-aware driving profile, same shape as the Google result.
 */
export async function computeMapboxRoute(waypoints: GeoPoint[]): Promise<ServerRouteResult> {
  const gatewayKey = process.env["MAPBOX_API_KEY"];
  const gatewayAuthKey = process.env["LOVABLE_API_KEY"];
  const directToken = process.env["MAPBOX_ACCESS_TOKEN"];
  const useGateway = Boolean(gatewayKey && gatewayAuthKey);
  if (!useGateway && !directToken) return { available: false, reason: "no_key" };

  const coords = waypoints.map((p) => `${p.lng},${p.lat}`).join(";");
  const query = "geometries=geojson&overview=full&language=ar";
  const url = useGateway
    ? `https://connector-gateway.lovable.dev/mapbox/directions/v5/mapbox/driving-traffic/${coords}?${query}`
    : `https://api.mapbox.com/directions/v5/mapbox/driving-traffic/${coords}?${query}&access_token=${directToken}`;

  const headers: Record<string, string> = { accept: "application/json" };
  if (useGateway) {
    headers["Authorization"] = `Bearer ${gatewayAuthKey}`;
    headers["X-Connection-Api-Key"] = gatewayKey as string;
  }

  try {
    const response = await fetch(url, { headers });
    if (!response.ok) {
      console.error(`Mapbox Directions failed [${response.status}]`);
      return { available: false, reason: "error" };
    }
    const body = (await response.json()) as {
      routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[];
    };
    const route = body.routes?.[0];
    if (!route) return { available: false, reason: "error" };
    return {
      available: true,
      points: route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
      distanceKm: route.distance / 1000,
      durationMinutes: Math.max(1, Math.round(route.duration / 60)),
    };
  } catch (error) {
    console.error("Mapbox Directions request error", error);
    return { available: false, reason: "error" };
  }
}
