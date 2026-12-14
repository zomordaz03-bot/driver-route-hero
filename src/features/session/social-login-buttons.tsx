import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { toAppError } from "@/data/api/client";
import { socialSignIn, type SocialSignInResult } from "@/data/api/aho-data-source";
import { localizeText } from "@/i18n/localize-text";
import { useLocalizedText } from "@/i18n/use-localized-text";
import type { SocialProvider } from "./social-auth";
import { SocialCancelled, collectSocialProof, socialProviders } from "./social-login";

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
      <path d="M16.37 12.67c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.87-.76-1.47.02-2.83.86-3.59 2.18-1.54 2.66-.39 6.6 1.1 8.76.73 1.06 1.6 2.24 2.73 2.2 1.1-.04 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.41 1.2-2.47-.03-.01-2.3-.88-2.32-3.52zM14.2 6.21c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.64-1.05 1.67-.92 2.66.97.07 1.96-.5 2.56-1.21z" />
    </svg>
  );
}

/**
 * Google / Apple buttons for the login screen. Shown only in native store builds
 * that carry the sign-in plugin; the web and older shells keep the email form only.
 */
export function SocialLoginButtons({
  disabled,
  onResult,
}: {
  disabled?: boolean;
  onResult: (result: SocialSignInResult) => void;
}) {
  const { text } = useLocalizedText();
  const [providers, setProviders] = useState<SocialProvider[]>([]);

  useEffect(() => {
    let alive = true;
    void socialProviders().then((list) => {
      if (alive) setProviders(list);
    });
    return () => {
      alive = false;
    };
  }, []);

  const mutation = useMutation({
    mutationFn: async (provider: SocialProvider) =>
      socialSignIn(provider, await collectSocialProof(provider)),
    onSuccess: onResult,
    onError: (error) => {
      if (error instanceof SocialCancelled) return;
      toast.error(localizeText(toAppError(error).message));
    },
  });

  if (providers.length === 0) return null;
  const busy = disabled || mutation.isPending;

  return (
    <div className="mt-5 space-y-3">
      <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
        <span className="h-px flex-1 bg-border" />
        {text("أو")}
        <span className="h-px flex-1 bg-border" />
      </div>
      {providers.includes("google") && (
        <Button
          type="button"
          variant="outline"
          className="h-12 w-full gap-2 bg-background text-base font-semibold"
          disabled={busy}
          onClick={() => mutation.mutate("google")}
        >
          <GoogleMark />
          {mutation.isPending && mutation.variables === "google"
            ? text("جارٍ الدخول…")
            : text("المتابعة باستخدام Google")}
        </Button>
      )}
      {providers.includes("apple") && (
        <Button
          type="button"
          className="h-12 w-full gap-2 bg-black text-base font-semibold text-white hover:bg-black/85 dark:bg-white dark:text-black dark:hover:bg-white/85"
          disabled={busy}
          onClick={() => mutation.mutate("apple")}
        >
          <AppleMark />
          {mutation.isPending && mutation.variables === "apple"
            ? text("جارٍ الدخول…")
            : text("المتابعة باستخدام Apple")}
        </Button>
      )}
    </div>
  );
}
