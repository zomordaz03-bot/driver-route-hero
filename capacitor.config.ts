import type { CapacitorConfig } from "@capacitor/cli";

// AHO Driver — حزمة مستقلة عن تطبيق العميل (com.aho.customer)
// حتى يتثبّت التطبيقان جنبًا إلى جنب على نفس الجهاز بدون تعارض.
const config: CapacitorConfig = {
  appId: "com.aho.driver",
  appName: "AHO Driver",
  webDir: "dist/client",
  backgroundColor: "#1D4ED8",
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
