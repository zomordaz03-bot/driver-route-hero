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
- Keep administrative registration geography separate from operational hubs and pricing; send governorate/area through the existing city/zone contract without inventing hub codes.
- Queue registration files and single-photo manual-review submissions in memory until authenticated upload; retain failures for retry and use the dedicated selfie endpoint with one neutral frame and reviewMode=manual, never fabricated pose frames.
- Personal-photo capture uses a shared single-photo camera without automated biometric approval; legacy anti-spoof helpers must not gate registration because admins own identity review.
- Only explicit server documentsVerified approval activates a driver; pending document review never blocks access to the app shell.
- Keep registration validation and server-field mapping in one shared session module; preserve structured API error details so the form can identify invalid fields without guessing from generic rejections.
