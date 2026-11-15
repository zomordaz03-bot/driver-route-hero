export interface ClientInfo {
  userAgent: string;
  hostname: string;
  inFrame: boolean;
  capacitorNative: boolean;
  reactNativeWebView: boolean;
  pathname?: string;
}

const PUBLIC_WEB_PATHS = new Set(["/delete-account", "/privacy", "/terms"]);

export function isPublicWebPath(pathname: string | undefined): boolean {
  if (!pathname) return false;
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return PUBLIC_WEB_PATHS.has(normalized);
}

/** True for public store-required pages, native shells and the editor preview. */
export function isAllowedClient(c: ClientInfo): boolean {
  if (isPublicWebPath(c.pathname)) return true;
  if (c.capacitorNative || c.reactNativeWebView) return true;
  const ua = c.userAgent;
  if (/AHODriverApp/.test(ua)) return true;
  // Android System WebView (older APK/AAB builds without the marker).
  if (/Android/.test(ua) && /; wv\)/.test(ua)) return true;
  // iOS WKWebView: mobile Safari always includes "Safari/"; embedded web views do not.
  if (/iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua)) return true;
  // Editor preview and local development.
  if (c.inFrame) return true;
  const h = c.hostname;
  if (h === "localhost" || h === "127.0.0.1" || h.startsWith("id-preview--") || h.endsWith(".lovableproject.com")) return true;
  return false;
}
