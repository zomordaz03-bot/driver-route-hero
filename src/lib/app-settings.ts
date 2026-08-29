/**
 * Take the user straight to this app's system settings so they can grant a
 * denied permission (camera, photos/files, notifications…). Native builds use
 * the Capacitor bridge; the web fallbacks cover iOS (`app-settings:`) and
 * Android (application-details intent).
 */
export async function openAppSettings(): Promise<void> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (Capacitor.isNativePlatform()) {
      const app = (await import("@capacitor/app")).App as unknown as {
        openSettings?: () => Promise<void>;
      };
      if (app.openSettings) {
        await app.openSettings();
        return;
      }
    }
  } catch {
    /* fall through to the URL schemes */
  }
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (/android/i.test(ua)) {
    window.location.href =
      "intent:#Intent;action=android.settings.APPLICATION_DETAILS_SETTINGS;scheme=package;end";
  } else {
    window.open("app-settings:", "_self");
  }
}
