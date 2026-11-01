export interface ClientInfo {
  userAgent: string;
  hostname: string;
  inFrame: boolean;
  capacitorNative: boolean;
  reactNativeWebView: boolean;
}

/** True for the native app shells (including older installs) and the editor preview. */
export function isAllowedClient(c: ClientInfo): boolean {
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
