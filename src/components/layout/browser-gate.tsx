import { useEffect, useState, type ReactNode } from "react";
import { isAllowedClient } from "./browser-gate-policy";
import { AhoLogo } from "@/components/common/aho-logo";

const PLAY_URL = "https://play.google.com/store/apps/details?id=com.aho.driver";

/** Hides the app from regular browsers; native shells and the editor preview pass through. */
export function BrowserGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"checking" | "allowed" | "blocked">("checking");

  useEffect(() => {
    const w = window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
      ReactNativeWebView?: unknown;
    };
    let inFrame = false;
    try { inFrame = window.self !== window.top; } catch { inFrame = true; }
    const ok = isAllowedClient({
      userAgent: navigator.userAgent,
      hostname: window.location.hostname,
      inFrame,
      capacitorNative: !!w.Capacitor?.isNativePlatform?.(),
      reactNativeWebView: !!w.ReactNativeWebView,
    });
    setState(ok ? "allowed" : "blocked");
  }, []);

  if (state === "allowed") return <>{children}</>;
  if (state === "checking") return <div className="min-h-dvh bg-background" />;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-background p-6 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-primary text-3xl font-bold text-primary-foreground">
        AHO
      </div>
      <h1 className="text-2xl font-bold text-foreground">تطبيق كابتن أهو مخصص للموبايل</h1>
      <p className="max-w-sm text-muted-foreground">
        حمّل التطبيق من متجر Google Play وافتحه من أيقونته على الشاشة.
      </p>
      <a
        href={PLAY_URL}
        className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground"
      >
        حمّل التطبيق من Google Play
      </a>
    </div>
  );
}
