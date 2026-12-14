// Apple "Return URL" for the driver Services ID (com.aho.driver.service).
// On Android the Apple sheet runs in a browser tab and posts its result here
// (response_mode=form_post). This route only hands that one-time result back to
// the app through aho-driver://apple-login; AHO verifies the identity token itself.
// Nothing is stored or logged.
import { createFileRoute } from "@tanstack/react-router";
import { appleCallbackRedirect } from "@/features/session/social-auth";

const MAX_BODY = 32 * 1024;

function handOff(fields: {
  state?: string | null;
  id_token?: string | null;
  code?: string | null;
  error?: string | null;
}) {
  return new Response(null, {
    status: 303,
    headers: {
      location: appleCallbackRedirect(fields),
      "cache-control": "no-store",
      "referrer-policy": "no-referrer",
    },
  });
}

export const Route = createFileRoute("/api/auth/apple/callback")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const text = await request.text().catch(() => "");
        if (text.length > MAX_BODY) return handOff({ error: "too_large" });
        const form = new URLSearchParams(text);
        return handOff({
          state: form.get("state"),
          id_token: form.get("id_token"),
          code: form.get("code"),
          error: form.get("error"),
        });
      },
      // Apple only posts; a direct visit can only report a failed sign-in back to the app.
      GET: async ({ request }) => {
        const url = new URL(request.url);
        return handOff({
          state: url.searchParams.get("state"),
          error: url.searchParams.get("error") ?? "invalid_request",
        });
      },
    },
  },
});
