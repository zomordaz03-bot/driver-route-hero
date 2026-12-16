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
- Mount one incoming order offer in the authenticated layout; use server expiry and server-authoritative accept/reject, and invalidate the offer pool for id-less SSE snapshots so every screen stays current.
- Real sign-in must use the live AHO source regardless of a previous review session; label review-only data and clear cached queries when accounts change to avoid mixing simulated and real orders.
- Registration uses the shared operational-area catalogue for explicit selection and maps it to governorate/center fields; the existing live /zones resolver supplies server zone codes, never fabricated identifiers.
- Queue registration files and single-photo manual-review submissions in memory until authenticated upload; retain failures for retry and use the dedicated selfie endpoint with one neutral frame and reviewMode=manual, never fabricated pose frames.
- Personal-photo capture uses a shared single-photo camera without automated biometric approval; legacy anti-spoof helpers must not gate registration because admins own identity review.
- Only explicit server documentsVerified approval activates a driver; pending document review never blocks access to the app shell.
- Keep account validation and server-field mapping in one session module; profile fields remain manual-review data, and external API rejections must never be hidden by fabricated or stripped payload values.
- Use the shared driver-review policy for activation checks in UI, queries and mutations; re-read server documentsVerified before real availability/acceptance calls and poll the profile so admin decisions reach the shell.
- Complete registration by saving the authenticated session and opening home before starting the upload queue; upload completion and failures must never gate or undo app entry.

- Driver auth codes (email and WhatsApp, register/login/reset) are sent and checked only by the official AHO backend (`/auth/request-otp`, `/auth/verify-otp`, `/auth/forgot-password`, `/auth/reset-password`); this app has no OTP routes, Twilio or Resend sending of its own, and never reads a code from a response — two code systems drift and a public send route can be abused.
- All email account creation/login calls request the mobile bearer flow; normalize nested and top-level tokens and replace base tokens after rider upgrade so no cookie-only or simulated session substitutes for real authentication.
- All native shells (Capacitor Android/iOS and Expo mobile/) load the published site URL so every store build matches the latest publish; never re-implement screens natively.
- Native shells allow only the primary custom domain (plus the Cloudflare challenge host) in-app; preview and *.lovable.app hosts are excluded from store builds to keep the trust chain to one production origin.
- Keep legal navigation in local routes with sandboxed approved-document frames, preventing policy links from launching external browser windows.
- Consume dashboard-owned campaigns and compensation through the existing rider config, with shared reactive subscriptions; never give drivers administrative editing controls or fake server confirmations.
- Separate operational-hub filtering from nationwide registration geography; preserve live server identifiers and do not infer a rider assignment from an unrelated address.
- Keep activity tracking separate from sign-in expiry; preserve credentials on transient renewal failure and honor explicit server revocation.
- Use one dashboard coverage policy for map layers and new-order eligibility; only explicit fresh hub/zone permissions with server GeoJSON boundaries authorize both pickup and drop-off, because local radii are not administrative permission.
- Export iOS store handoffs as standalone Capacitor shells without web server credentials; the existing hosted app remains the screen source.
- Maintain the standalone iOS repository README source in docs/IOS_REPOSITORY_README.md and keep its version and handoff aligned with Xcode settings; this prevents shell documentation from drifting without replacing the web project's README or package manifest.
- Keep canonical brand colors in global CSS semantic tokens; map rendering and startup UI consume those tokens so page colors cannot drift independently.
- Shared AppHeader/AuthShell own header surfaces and use the Button header variant for readable controls; keep status badges on neutral surfaces to preserve operational meanings.
- Delivery settlement failures must stay visible and retry only cash confirmation with its stable key; terminal delivery never falls back to a coarse local transition because it can hide financial errors.
- Keep pending proof images in memory only, persist server confirmation metadata without image bytes, and wipe both on logout; this avoids unencrypted customer photos in browser storage.
- Use explicit compatible CSP sources in the shared security-header policy; SSR inline scripts/styles remain permitted until nonce integration is verified with the hosted runtime.
- Resolve mock repositories through a DEV-only dynamic import so production uses the live source without a static mock dependency.
- Run scheduled Android static analysis in private GitHub runners using loopback MobSF and unsigned analysis artifacts; retain only count summaries because raw scanner reports may expose sensitive content.
- Periodic auto-repair may propose only explicitly unsafe Android application flags in a review PR; never auto-merge, publish, change permissions or modify account/financial logic.
- Routes: Google first (owner connection, then managed; explicit GOOGLE_API_KEY when unlinked), Mapbox/OSM fallback; verify the AHO rider session and bounded coordinates before any paid call.
- Detect AHO Kiosk/Mart via store-kind.ts (server store.type first, exact name fallback); kiosk orders skip store navigation and pickup proximity because they have no fixed branch.
- Purchase funding and shift summaries consume validated server piaster fields only; calling operations never creates a transfer or a settlement because financial confirmation belongs to AHO.
- Order proof uses getUserMedia with fresh GPS/capture-time metadata and no file-input fallback; only server-confirmed proofs unlock handover, because gallery uploads and queued captures are not confirmation.
- Mart picking is an order-scoped checklist reset when the active order changes; server inventory and fulfillment authorization remain authoritative.
- Payout wallet lives in src/features/wallet/payout-wallet.ts, keyed per driver id on-device until the AHO profile API stores it; validation is shared so UI and future sync agree.
- Order alerts ring max 20s and stop on tap; native pushes use channel aho_orders.
- Server functions use `.validator()` (TanStack Start >=1.170).
- Localize application-owned display strings through the shared locale-bound text helpers; keep raw server identifiers, form values and customer-entered content unchanged so language changes cannot alter business payloads.
- Keep official support links in support-contact.ts; cached or remote contact values must not override them, preventing stale numbers across screens.
- Resolve startup through startup-destination.ts after mount without a splash or timer; saved sessions still enter home directly.
- Maps prefer the linked public token and bounded SDK tile caching with provider expiry; server-side map APIs go through the connector gateway with the connection key, and never bulk-cache tiles or order data.
- Withdrawals and order chat are server-only (no on-device queue or fake messages) so the dashboard sees them.
- Offers use useActionableOffers; steps from DELIVERY_FLOW, aliases from normalizeStatusAlias.
- Share Google/Apple controls on login/register: native uses Capgo, browsers use official Google/Apple SDKs with memory-only proofs and checked Apple state. AHO verifies /auth/oauth/:provider with app "driver"; needsRiderRegistration finishes /register without password/email code. Keep aho-driver://apple-login plugin-owned.
