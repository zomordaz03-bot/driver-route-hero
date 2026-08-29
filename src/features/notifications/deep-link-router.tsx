import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";
import { subscribeDeepLinks } from "./deep-link-bus";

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
      void router.navigate({ to: path, replace: false });
    });
  }, [router]);

  return null;
}
