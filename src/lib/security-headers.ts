/** Explicit sources required by SSR, fonts, maps, web push and local legal frames. */
export const APP_CSP = [
  "default-src 'self'",
  // SSR bootstrap is inline; removing this needs end-to-end nonce support.
  "script-src 'self' 'unsafe-inline' https://www.gstatic.com https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "connect-src 'self' https://api.mapbox.com https://events.mapbox.com https://*.tiles.mapbox.com https://router.project-osrm.org https://*.tile.openstreetmap.org https://fcmregistrations.googleapis.com https://firebaseinstallations.googleapis.com https://www.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' https://fonts.gstatic.com",
  "worker-src 'self' blob:",
  "frame-src 'self' https://www.aho-eg.com https://challenges.cloudflare.com",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");