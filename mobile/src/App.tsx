// AHO Driver (Expo) — يعرض نفس التطبيق الكامل المنشور، حتى تكون نسخة
// إكسبو مطابقة 100% لنسخة جوجل بلاي والمعاينة وتتحدث تلقائيًا مع كل نشر.
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Linking, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as Location from "expo-location";
import { WebView, type WebViewNavigation } from "react-native-webview";

export const APP_URL = "https://server-driver.aho-server.online";
// Hosts that load inside the app; anything else (WhatsApp, maps, legal pages) opens externally.
const INTERNAL_HOSTS = ["aho-server.online", "challenges.cloudflare.com", "lovable.app"];
const APP_HOST = new URL(APP_URL).host;

export default function App() {
  const ref = useRef<WebView>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Location.requestForegroundPermissionsAsync().catch(() => undefined);
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (canGoBack) {
        ref.current?.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [canGoBack]);

  const onNav = useCallback((s: WebViewNavigation) => setCanGoBack(s.canGoBack), []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" backgroundColor="#1E5BD8" />
      <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
        <WebView
          ref={ref}
          source={{ uri: APP_URL }}
          applicationNameForUserAgent="AHODriverApp"
          onNavigationStateChange={onNav}
          onLoadEnd={() => setLoading(false)}
          geolocationEnabled
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled
          allowsBackForwardNavigationGestures
          mediaCapturePermissionGrantType="grant"
          allowsInlineMediaPlayback
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={(req) => {
            const host = (() => {
              try { return new URL(req.url).host; } catch { return APP_HOST; }
            })();
            // Sub-frames (Cloudflare checks, maps tiles) must never leave the app.
            if ((req as { isTopFrame?: boolean }).isTopFrame === false) return true;
            if (
              host === APP_HOST ||
              INTERNAL_HOSTS.some((h) => host === h || host.endsWith("." + h)) ||
              /^(about|data|blob):/.test(req.url)
            ) return true;
            Linking.openURL(req.url).catch(() => undefined);
            return false;
          }}
        />
        {loading && (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color="#ffffff" />
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#1E5BD8" },
  loader: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", backgroundColor: "#1E5BD8" },
});
