export type LiveProofCapture = {
  capturedAt: string;
  lat: number;
  lng: number;
  accuracy: number;
  captureSource: "live_camera";
};

export function validLiveCapture(value: LiveProofCapture): boolean {
  return value.captureSource === "live_camera" && Number.isFinite(Date.parse(value.capturedAt)) &&
    Number.isFinite(value.lat) && Math.abs(value.lat) <= 90 &&
    Number.isFinite(value.lng) && Math.abs(value.lng) <= 180 &&
    Number.isFinite(value.accuracy) && value.accuracy >= 0;
}

/** Request a new GPS fix, not the older map position, for each shutter press. */
export async function freshCapturePosition(): Promise<GeolocationPosition> {
  if (!navigator.geolocation) throw new Error("GPS unavailable");
  return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, {
    enableHighAccuracy: true, maximumAge: 0, timeout: 15000,
  }));
}