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
    // Keep our own pages and security checks inside the app so Chrome never opens on launch.
    allowNavigation: [
      "server-driver.aho-server.online",
      "*.aho-server.online",
      "driver-route-hero.lovable.app",
      "*.lovable.app",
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
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: "#FFFFFF",
      androidSplashResourceName: "splash",
      showSpinner: false,
    },
  },
};

export default config;
