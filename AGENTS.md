<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep visible back navigation in shared AppShell/AuthShell, with destination rules in back-navigation.ts; direct links must not leave the app.
- Mount NativeExperience once in the root for Android back handling; consume dialogs first and minimize only after a second root Back press.
- Use shared safe-area CSS and dynamic viewport height for app chrome; native containers fill the device while content stays readable on tablets.
- Share campaign artwork through one asset catalogue; preserve full poster proportions in onboarding and the home gallery so embedded Arabic text remains visible.
- Mount one incoming order offer in the authenticated layout; server expiry and accept/reject are authoritative; invalidate the offer pool on id-less SSE snapshots.
- Real sign-in must use the live AHO source regardless of a previous review session; label review-only data and clear cached queries when accounts change to avoid mixing simulated and real orders.
- Registration selects from the shared operational-area catalogue mapped to governorate/center; server zone codes come from the live /zones resolver, never fabricated.
- Queue registration files and manual-review selfies in memory until authenticated upload; keep failures for retry; selfie endpoint takes one neutral frame with reviewMode=manual, never fabricated poses.
- Personal-photo capture uses a shared single-photo camera without automated biometric approval; legacy anti-spoof helpers must not gate registration because admins own identity review.
- Only explicit server documentsVerified approval activates a driver; pending document review never blocks access to the app shell.
- Keep account validation and server-field mapping in one session module; profile fields are manual-review data; never hide API rejections with fabricated or stripped values.
- Use the shared driver-review policy for activation in UI, queries and mutations; re-read server documentsVerified before availability/acceptance calls and poll the profile.
- Complete registration by saving the authenticated session and opening home before starting the upload queue; upload completion and failures must never gate or undo app entry.

- Driver auth codes (email and WhatsApp, register/login/reset) are sent and checked only by the official AHO backend (`/auth/request-otp`, `/auth/verify-otp`, `/auth/forgot-password`, `/auth/reset-password`); this app has no OTP routes, Twilio or Resend sending of its own, and never reads a code from a response — two code systems drift and a public send route can be abused.
- Email sign-up/login request the mobile bearer flow; normalize nested and top-level tokens and replace base tokens after rider upgrade; no cookie-only or simulated session.
- All native shells (Capacitor Android/iOS and Expo mobile/) load the published site URL so every store build matches the latest publish; never re-implement screens natively.
- Native shells allow only the primary custom domain (plus the Cloudflare challenge host) in-app; preview and *.lovable.app hosts stay out of store builds.
- Keep legal navigation in local routes with sandboxed approved-document frames, preventing policy links from launching external browser windows.
- Consume dashboard-owned campaigns and compensation through the existing rider config, with shared reactive subscriptions; never give drivers administrative editing controls or fake server confirmations.
- Separate operational-hub filtering from nationwide registration geography; preserve live server identifiers and do not infer a rider assignment from an unrelated address.
- Keep activity tracking separate from sign-in expiry; preserve credentials on transient renewal failure and honor explicit server revocation.
- One dashboard coverage policy drives map layers and offer eligibility: only fresh hub/zone permissions with server GeoJSON authorize pickup and drop-off; local radii are not permission.
- Export iOS store handoffs as standalone Capacitor shells without web server credentials; the existing hosted app remains the screen source.
- Keep the standalone iOS repo README source in docs/IOS_REPOSITORY_README.md, aligned with Xcode version settings; never replace the web project's README or manifest.
- Keep canonical brand colors in global CSS semantic tokens; map rendering and startup UI consume those tokens so page colors cannot drift independently.
- Shared AppHeader/AuthShell own header surfaces and use the Button header variant for readable controls; keep status badges on neutral surfaces to preserve operational meanings.
- Delivery settlement failures stay visible and retry only cash confirmation with its stable key; terminal delivery never falls back to a coarse local transition.
- Pending order-proof photos live in memory plus the IndexedDB proof vault (never localStorage) until server confirmation, age-limited and wiped on logout/account switch; owner chose restart-safe retry, photos show the order only.
- Use explicit compatible CSP sources in the shared security-header policy; SSR inline scripts/styles remain permitted until nonce integration is verified with the hosted runtime.
- Resolve mock repositories through a DEV-only dynamic import so production uses the live source without a static mock dependency.
- Scheduled Android static analysis runs in private GitHub runners with loopback MobSF and unsigned artifacts; keep only count summaries.
- Periodic auto-repair may propose only explicitly unsafe Android application flags in a review PR; never auto-merge, publish, change permissions or modify account/financial logic.
- Routes: Google first (owner connection, then managed; explicit GOOGLE_API_KEY when unlinked), Mapbox/OSM fallback; verify the AHO rider session and bounded coordinates before any paid call.
- Detect AHO Kiosk/Mart via store-kind.ts (server store.type first, exact name fallback); kiosk orders skip store navigation and pickup proximity because they have no fixed branch.
- Purchase funding and shift summaries consume validated server piaster fields only; calling operations never creates a transfer or a settlement because financial confirmation belongs to AHO.
- Order proof uses getUserMedia with fresh GPS/capture-time metadata, no file-input fallback; only server-confirmed proofs unlock handover.
- Mart picking is an order-scoped checklist reset when the active order changes; server inventory and fulfillment authorization remain authoritative.
- Payout wallet lives in src/features/wallet/payout-wallet.ts, keyed per driver id on-device until the AHO profile API stores it; validation is shared so UI and future sync agree.
- Order alerts ring until accept/decline or the offer deadline (30s default); pushes ring on channel aho_orders_ring.
- Background tracking: the native service POSTs fixes to /api/rider-location, which forwards to AHO /rider/location with the driver's bearer; hidden WebView requests get throttled.
- Hub supervisor phone comes only from /config/rider (hub, then global), with the official operations number as fallback; the app never edits it.
- Server functions use `.validator()` (TanStack Start >=1.170).
- Localize app-owned display strings via the shared locale helpers; never translate server identifiers, form values or customer content, so payloads stay unchanged.
- Keep official support links in support-contact.ts; cached or remote contact values must not override them, preventing stale numbers across screens.
- Resolve startup through startup-destination.ts after mount without a splash or timer; saved sessions still enter home directly.
- Maps prefer the linked public token with bounded SDK tile caching; server map APIs go through the connector gateway; never bulk-cache tiles or order data.
- Withdrawals and order chat are server-only (no on-device queue or fake messages) so the dashboard sees them.
- Offers use useActionableOffers; steps from DELIVERY_FLOW, aliases from normalizeStatusAlias.
- Google/Apple controls are shared on login/register: Capgo natively, official SDKs in browsers with memory-only proofs. AHO verifies /auth/oauth/:provider (app "driver"); needsRiderRegistration finishes /register. aho-driver://apple-login stays plugin-owned.
