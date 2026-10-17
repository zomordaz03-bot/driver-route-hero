import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "@tanstack/react-router";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { toast } from "sonner";
import { backDestination } from "@/lib/back-navigation";
import { useI18n } from "@/i18n/i18n-provider";

export function useAppBack() {
  const router = useRouter();
  const { locale } = useI18n();
  return useCallback(() => {
    const action = backDestination(router.state.location.pathname, router.history.canGoBack());
    if (action.kind === "history") router.history.back();
    else if (action.kind === "replace") void router.navigate({ to: action.to, replace: true });
    else toast.info(locale === "ar" ? "أنت في الصفحة الرئيسية" : "You are on the home screen");
  }, [router, locale]);
}

export function NativeExperience() {
  const router = useRouter();
  const goBack = useAppBack();
  const { locale } = useI18n();
  const lastBack = useRef(0);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    document.documentElement.classList.add("native-app");
    if (Capacitor.getPlatform() !== "android") return;
    let disposed = false;
    let listener: PluginListenerHandle | undefined;
    void import("@capacitor/app").then(async ({ App }) => {
      const handle = await App.addListener("backButton", () => {
        // A modal must consume Back before the underlying screen can navigate.
        if (document.querySelector('[role="dialog"], [role="alertdialog"]')) {
          document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
          return;
        }
        const path = router.state.location.pathname;
        if ((path === "/home" || path === "/login" || path === "/onboarding") && !router.history.canGoBack()) {
          const now = Date.now();
          if (now - lastBack.current < 2000) {
            lastBack.current = 0;
            void App.minimizeApp();
          } else {
            lastBack.current = now;
            toast.info(locale === "ar" ? "اضغط رجوع مرة كمان للخروج" : "Press back again to leave");
          }
          return;
        }
        lastBack.current = 0;
        goBack();
      });
      if (disposed) void handle.remove();
      else listener = handle;
    }).catch(() => {});
    return () => {
      disposed = true;
      void listener?.remove();
    };
  }, [goBack, router, locale]);
  return null;
}