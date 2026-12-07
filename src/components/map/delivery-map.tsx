import { useLocalizedText } from "@/i18n/use-localized-text";
import { useEffect, useMemo, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type { GeoPoint } from "@/data/types";
import { fetchRoute, type RoutePath } from "@/features/navigation/geo";
import { getMapToken } from "@/features/navigation/map-token.functions";
import { api } from "@/data/api/http";
import { localStore } from "@/lib/storage";
import { coverageGeoJSON } from "@/data/delivery-coverage";
import { useDeliveryCoverage } from "@/features/config/use-delivery-coverage";
import { useI18n } from "@/i18n/i18n-provider";
import { browserMapToken, MAP_PERFORMANCE } from "./map-performance";

/**
 * Browser-only interactive delivery map (Mapbox GL).
 * Must be loaded lazily behind <ClientOnly> — mapbox-gl touches window at import time.
 * Without a Mapbox token it degrades to an OSM raster style so navigation never breaks.
 */

const SVG = {
  store:
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16l1 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z"/><path d="M5 11v9h14v-9"/></svg>',
  home:
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 10v10h14V10"/></svg>',
  driver:
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h6l-2-9h3"/><path d="M5 8h5"/></svg>',
};

const OSM_STYLE: mapboxgl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://a.tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

function mapColor(name: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return value;
  ctx.fillStyle = value;
  // Canvas serializes OKLCH unchanged; Mapbox needs legacy sRGB colors.
  ctx.fillRect(0, 0, 1, 1);
  const pixel = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${pixel[0] ?? 0}, ${pixel[1] ?? 0}, ${pixel[2] ?? 0})`;
}

function pinElement(background: string, glyph: string) {
  const el = document.createElement("div");
  el.style.cssText = `display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:var(${background});color:var(--brand-foreground);box-shadow:var(--shadow-map-pin);border:2px solid var(--brand-foreground)`;
  el.innerHTML = glyph;
  return el;
}

/**
 * handover v4 (2026-09-03): the backend mints a 59-minute Mapbox token at
 * GET /config/map-token; it is cached until five minutes before expiry and the
 * local env token stays as the fallback for older deployments.
 */
const MAP_TOKEN_CACHE_KEY = "driver.mapbox.token";

async function resolveMapboxToken(): Promise<string> {
  // A stable public credential avoids a server round trip and rotating cache URLs.
  const connected = browserMapToken(import.meta.env['VITE_LOVABLE_CONNECTOR_MAPBOX_PUBLIC_TOKEN']);
  if (connected) return connected;
  const cached = localStore.get<{ token: string; expiresAt: number }>(MAP_TOKEN_CACHE_KEY);
  if (browserMapToken(cached?.token) && cached && cached.expiresAt > Date.now()) return cached.token;
  try {
    const raw = await api<Record<string, unknown>>("/config/map-token");
    const token = browserMapToken(raw?.["token"]);
    if (token) {
      const expiresAt =
        typeof raw["expiresAt"] === "string"
          ? new Date(raw["expiresAt"] as string).getTime() - 5 * 60_000
          : Date.now() + 54 * 60_000;
      localStore.set(MAP_TOKEN_CACHE_KEY, { token, expiresAt });
      return token;
    }
  } catch {
    // fall through to the locally provisioned token
  }
  const local = await getMapToken().catch(() => ({ token: "" }));
  return browserMapToken(local.token);
}

export type DeliveryMapProps = {
  store: GeoPoint | null;
  customer: GeoPoint;
  driver: GeoPoint | null;
  /** true while the driver is heading to the store, false when heading to the customer */
  toStore: boolean;
  followDriver: boolean;
  onRoute?: (route: RoutePath) => void;
};

export default function DeliveryMap({
  store,
  customer,
  driver,
  toStore,
  followDriver,
  onRoute,
}: DeliveryMapProps) {
  const { text } = useLocalizedText();
  const { locale } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const coverage = useDeliveryCoverage();
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const mapLocaleRef = useRef(locale);
  const markersRef = useRef<Record<string, mapboxgl.Marker>>({});
  const fittedRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [route, setRoute] = useState<RoutePath | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void resolveMapboxToken()
      .then((result) => alive && setToken(result))
      .catch(() => alive && setToken(""));
    return () => {
      alive = false;
    };
  }, []);

  // --- map bootstrap (once the token lookup resolved, empty string = no token)
  useEffect(() => {
    if (token === null || !containerRef.current || mapRef.current) return;
    const center = driver ?? store ?? customer;
    mapLocaleRef.current = locale;
    mapboxgl.accessToken = token;
    // Keep workers warm across navigation without persisting customer/order data.
    mapboxgl.prewarm();
    const map = new mapboxgl.Map({
      ...MAP_PERFORMANCE,
      container: containerRef.current,
      style: token ? "mapbox://styles/mapbox/streets-v12" : OSM_STYLE,
      center: [center.lng, center.lat],
      zoom: 14,
      language: locale,
      attributionControl: false,
    });
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "bottom-right");
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-left");
    const resize = new ResizeObserver(() => map.resize());
    resize.observe(containerRef.current);
    map.on("style.load", () => {
      const closed = mapColor("--destructive");
      const open = mapColor("--success");
      const primary = mapColor("--brand");
      map.addSource("closed-territory", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[-180,-85],[180,-85],[180,85],[-180,85],[-180,-85]]] } } });
      map.addLayer({ id: "closed-territory", type: "fill", source: "closed-territory", paint: { "fill-color": closed, "fill-opacity": 0.16 } });
      map.addSource("delivery-coverage", { type: "geojson", data: coverageGeoJSON() });
      map.addLayer({ id: "open-coverage", type: "fill", source: "delivery-coverage", filter: ["==", ["get", "open"], true], paint: { "fill-color": open, "fill-opacity": 0.45 } });
      map.addLayer({ id: "closed-coverage", type: "fill", source: "delivery-coverage", filter: ["==", ["get", "open"], false], paint: { "fill-color": closed, "fill-opacity": 0.45 } });
      map.addLayer({ id: "coverage-outline", type: "line", source: "delivery-coverage", paint: { "line-color": ["case", ["get", "open"], open, closed], "line-width": 2 } });
      map.addSource("route", {
        type: "geojson",
        data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [] } },
      });
      map.addLayer({
        id: "route-halo",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": primary, "line-width": 10, "line-opacity": 0.25 },
      });
      map.addLayer({
        id: "route-line",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": primary, "line-width": 5 },
      });
      setReady(true);
    });
    mapRef.current = map;
    return () => {
      resize.disconnect();
      map.remove();
      mapRef.current = null;
      markersRef.current = {};
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!ready || !token || mapLocaleRef.current === locale) return;
    mapLocaleRef.current = locale;
    setReady(false);
    mapRef.current?.setLanguage(locale);
  }, [ready, token, locale]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const source = map.getSource("delivery-coverage") as mapboxgl.GeoJSONSource | undefined;
    source?.setData(coverageGeoJSON(coverage));
  }, [ready, coverage]);

  const waypoints = useMemo(() => {
    const points: GeoPoint[] = [];
    if (driver) points.push(driver);
    if (store && toStore) points.push(store);
    points.push(customer);
    return points;
  }, [driver, store, customer, toStore]);

  useEffect(() => {
    if (waypoints.length < 2) return;
    const controller = new AbortController();
    void fetchRoute(waypoints, controller.signal).then((result) => {
      setRoute(result);
      onRoute?.(result);
    });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(waypoints)]);

  // --- markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const spec: [string, GeoPoint | null, string, string][] = [
      ["store", store, "--brand-accent", SVG.store],
      ["customer", customer, "--brand", SVG.home],
      ["driver", driver, "--success", SVG.driver],
    ];
    for (const [key, point, color, glyph] of spec) {
      const existing = markersRef.current[key];
      if (!point) {
        existing?.remove();
        delete markersRef.current[key];
        continue;
      }
      if (existing) existing.setLngLat([point.lng, point.lat]);
      else
        markersRef.current[key] = new mapboxgl.Marker({ element: pinElement(color, glyph) })
          .setLngLat([point.lng, point.lat])
          .addTo(map);
    }
  }, [ready, store, customer, driver, toStore]);

  // --- route line + initial fit
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const coords = (route?.points ?? []).map((p) => [p.lng, p.lat] as [number, number]);
    const source = map.getSource("route") as mapboxgl.GeoJSONSource | undefined;
    source?.setData({
      type: "Feature",
      properties: {},
      geometry: { type: "LineString", coordinates: coords },
    });
    if (!fittedRef.current && coords.length > 1) {
      fittedRef.current = true;
      const bounds = coords.reduce(
        (acc, c) => acc.extend(c),
        new mapboxgl.LngLatBounds(coords[0], coords[0]),
      );
      map.fitBounds(bounds, { padding: 48, duration: 600 });
    }
  }, [ready, route]);

  // --- follow the driver while navigating
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !followDriver || !driver) return;
    map.easeTo({ center: [driver.lng, driver.lat], duration: 800 });
  }, [ready, followDriver, driver]);

  return <div className="relative h-full w-full"><div ref={containerRef} className="h-full w-full" /><div className="absolute bottom-3 start-3 flex flex-wrap gap-3 rounded-md border border-border bg-background/95 px-3 py-2 text-xs text-foreground"><span className="flex items-center gap-1"><span className="size-2 rounded-full bg-success" />{text("مفتوح للتوصيل")}</span><span className="flex items-center gap-1"><span className="size-2 rounded-full bg-destructive" />{text("خارج الخدمة")}</span></div></div>;
}
