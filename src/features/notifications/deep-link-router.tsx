import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";
import { secureStorage } from "@/lib/storage";
import { isPublicDeepLink, storePendingDeepLink, subscribeDeepLinks } from "./deep-link-bus";

/**
 * Mounted once at the app root so notification deep links resolve on every
 * screen — including the auth screens — instead of only inside the
 * authenticated shell.
 */
export function DeepLinkRouter() {
  const router = useRouter();

  useEffect(() => {
    return subscribeDeepLinks((path) => {
      if (router.state.location.pathname === path) return;

      // Signed out: navigating straight there hits the auth guard and the
      // intent is lost. Park it and let the authenticated shell replay it.
      if (!isPublicDeepLink(path) && !secureStorage.getToken()) {
        // Park it: the splash/login flow decides the next screen, and the
        // authenticated shell replays the intent right after sign-in.
        storePendingDeepLink(path);
        return;
      }

      void router.navigate({ to: path, replace: false });
    });
  }, [router]);

  return null;
}
