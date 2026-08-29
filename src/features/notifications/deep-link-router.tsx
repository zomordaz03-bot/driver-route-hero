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
        storePendingDeepLink(path);
        // On the splash route the app is already deciding where to go; racing
        // it with a second navigation breaks the in-flight match.
        if (router.state.location.pathname !== "/" && router.state.location.pathname !== "/login") {
          void router.navigate({ to: "/login", replace: true });
        }
        return;
      }

      void router.navigate({ to: path, replace: false });
    });
  }, [router]);

  return null;
}
