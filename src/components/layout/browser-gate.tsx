import { useLocalizedText } from "@/i18n/use-localized-text";
import { useEffect, useState, type ReactNode } from "react";
import { isAllowedClient } from "./browser-gate-policy";
import { AhoLogo } from "@/components/common/aho-logo";

const PLAY_URL = "https://play.google.com/store/apps/details?id=com.aho.driver";

/** Hides the app from regular browsers; native shells and the editor preview pass through. */
export function BrowserGate({ children }: { children: ReactNode }) {
  const { text } = useLocalizedText();
  const [state, setState] = useState<"checking" | "allowed" | "blocked">("checking");

  useEffect(() => {
    (window as unknown as { __AHO_READY?: boolean }).__AHO_READY = true;
    document.getElementById("aho-boot-fail")?.remove();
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
      pathname: window.location.pathname,
    });
    setState(ok ? "allowed" : "blocked");
  }, []);

  if (state === "allowed") return <>{children}</>;
  if (state === "checking") return <div className="min-h-dvh bg-background" />;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background p-6 text-center">
      <div className="flex items-center justify-center rounded-[2rem] bg-white px-9 py-7 shadow-2xl ring-1 ring-black/10">
        <AhoLogo className="h-20 w-auto" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-foreground">{text("تطبيق كابتن أهو مخصص للموبايل")}</h1>
        <p className="max-w-sm text-muted-foreground">
          {text("حمّل التطبيق من متجر Google Play وافتحه من أيقونته على الشاشة.")}</p>
      </div>
      <a
        href={PLAY_URL}
        className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground"
      >
        {text("حمّل التطبيق من Google Play")}</a>
    </div>
  );
}
