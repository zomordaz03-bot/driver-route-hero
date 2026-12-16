import type { CapacitorConfig } from "@capacitor/cli";

// AHO Driver — حزمة مستقلة عن تطبيق العميل (com.aho.customer)
// حتى يتثبّت التطبيقان جنبًا إلى جنب على نفس الجهاز بدون تعارض.
const config: CapacitorConfig = {
  appId: "com.aho.driver",
  appName: "AHO Driver",
  webDir: "capacitor-web",
  backgroundColor: "#FFFFFF",
  // التطبيق SSR — الـ WebView يحمّل النسخة المنشورة مباشرة.
  server: {
    url: "https://server-driver.aho-server.online",
    cleartext: false,
    // Shown from inside the app when the site can't load (no internet): a clear Arabic message + retry.
    errorPath: "offline.html",
    // Keep our own pages and security checks inside the app so Chrome never opens on launch.
    allowNavigation: [
      "server-driver.aho-server.online",
      "challenges.cloudflare.com",
    ],
  },
  appendUserAgent: "AHODriverApp",
  android: {
    allowMixedContent: false,
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    // Native Google / Apple sign-in (src/features/session/social-login.ts); other providers are not bundled.
    SocialLogin: {
      providers: {
        google: true,
        apple: true,
        facebook: false,
        twitter: false,
      },
      logLevel: 1,
    },
    // No launch logo: the app opens straight to its first screen (owner decision).
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: true,
      backgroundColor: "#FFFFFF",
      androidSplashResourceName: "splash",
      showSpinner: false,
      androidScaleType: "CENTER_INSIDE",
    },
  },
};

export default config;
