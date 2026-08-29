import type { CapacitorConfig } from "@capacitor/cli";

// AHO Driver — حزمة مستقلة عن تطبيق العميل (com.aho.customer)
// حتى يتثبّت التطبيقان جنبًا إلى جنب على نفس الجهاز بدون تعارض.
const config: CapacitorConfig = {
  appId: "com.aho.driver",
  appName: "AHO Driver",
  webDir: "capacitor-web",
  backgroundColor: "#1D4ED8",
  // التطبيق SSR — الـ WebView يحمّل النسخة المنشورة مباشرة.
  server: {
    url: "https://driver-route-hero.lovable.app",
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: "#1D4ED8",
      androidSplashResourceName: "splash",
      showSpinner: false,
    },
  },
};

export default config;
