# Mobile app experience
- [x] Diagnose review-account isolation and fix driver offer refresh, global accept/decline flow, and regression tests (20 passed; synthetic browser acceptance verified at 390px and 1280px).
- [ ] Verify a real customer-to-driver order end-to-end — blocked: no authenticated real rider session, available-order API returns 401, and customer project is inaccessible from this workspace; server fan-out and atomic assignment remain unverified.
- [x] Add uploaded campaign artwork to onboarding and an unobtrusive home gallery; verify image rendering and navigation at phone, tablet, and desktop sizes.
- [x] Compare customer app and audit screen navigation.
- [x] Add consistent visible and Android back handling, and native-like screen behavior.
- [x] Verify navigation and phone/tablet layouts in browser; Android hardware Back still requires device verification.
- [x] Build and validate a signed version 1.0.1 AAB using the existing upload key.
- [x] Replace app launcher icons (Android mipmaps + adaptive icon + web favicon) with the uploaded AHO delivery logo; build signed v1.0.2 AAB (versionCode 3) and 512px store icon.
- [ ] Publish website changes when requested; verify Android hardware Back on a real device and add Firebase configuration when supplied.