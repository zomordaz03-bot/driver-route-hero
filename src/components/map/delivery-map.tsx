import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, Marker, Polyline, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { GeoPoint } from "@/data/types";
import { fetchRoute, type RoutePath } from "@/features/navigation/geo";

/**
 * Browser-only interactive delivery map.
 * Must be loaded lazily behind <ClientOnly> — Leaflet touches window at import time.
 */

function pinIcon(background: string, glyph: string) {
  return L.divIcon({
    className: "",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:${background};color:#fff;font-size:15px;font-weight:700;box-shadow:0 6px 16px rgba(0,0,0,.28);border:2px solid #fff">${glyph}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

const storeIcon = pinIcon("#F59E0B", "🏪");
const customerIcon = pinIcon("#1D4ED8", "🏠");
const driverIcon = pinIcon("#16a34a", "🛵");

function FitBounds({ points, follow }: { points: GeoPoint[]; follow: GeoPoint | null }) {
  const map = useMap();
  const fitted = useRef(false);

  useEffect(() => {
    if (fitted.current || points.length === 0) return;
    fitted.current = true;
    map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [40, 40] });
  }, [map, points]);

  useEffect(() => {
    if (follow) map.panTo([follow.lat, follow.lng], { animate: true });
  }, [map, follow]);

  return null;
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
  const [route, setRoute] = useState<RoutePath | null>(null);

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

  const line = route ? route.points.map((p) => [p.lat, p.lng] as [number, number]) : [];
  const center = driver ?? store ?? customer;
  const markers = [driver, store, customer].filter(Boolean) as GeoPoint[];

  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={14}
      scrollWheelZoom
      className="h-full w-full"
      attributionControl={false}
    >
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} />
      {route && route.points.length > 1 ? (
        <>
          <Polyline
            positions={line}
            pathOptions={{ color: "#1D4ED8", weight: 7, opacity: 0.25 }}
          />
          <Polyline
            positions={line}
            pathOptions={{ color: "#1D4ED8", weight: 4 }}
          />
        </>
      ) : null}
      {store ? <Marker position={[store.lat, store.lng]} icon={storeIcon} /> : null}
      <Marker position={[customer.lat, customer.lng]} icon={customerIcon} />
      {driver ? <Marker position={[driver.lat, driver.lng]} icon={driverIcon} /> : null}
      <FitBounds points={markers} follow={followDriver ? driver : null} />
    </MapContainer>
  );
}
