# AHO Driver — iOS engineering handoff

## Scope and application identity

This delivery contains the Capacitor iOS shell, icons, launch assets and native configuration. It loads the existing production application, not a separate implementation of its screens. It does not contain server source, server credentials, Apple certificates, passwords or provisioning profiles.

- Display name: AHO Driver
- Bundle identifier: `com.aho.driver` (separate from the customer application)
- Release version: `1.1.7`; build number: `18`. Increase the build number if already used in App Store Connect.
- Production URL: `https://server-driver.aho-server.online`
- Native user-agent marker: `AHODriverApp`. Preserve this marker so the hosted application recognizes the native shell.
- Keep `server.allowNavigation` limited to the production domain and `challenges.cloudflare.com`; do not add preview hosts or unrelated redirect destinations.

## macOS build

Use Node 22 or later and the current App Store-supported Xcode release. Select the installed Xcode command-line tools and install its iOS platform support.

```sh
npm install
npm run ios:sync
npm run ios:open
```

The remote application is server-rendered. Do not replace `server.url` with a static export or reimplement its screens. `capacitor-web/` is the local fallback only. Sync generates the native configuration and public resources. Commit `package-lock.json` after dependency installation for subsequent reproducible builds.

In Xcode, select target **App** → Signing & Capabilities, choose the AHO Apple Developer Team and enable automatic signing. Keep the bundle identifier unchanged. Add **Push Notifications** to the target and regenerate profiles. This adds the correct `aps-environment` entitlement through Xcode signing. Enable Background Modes → Remote notifications only if a tested implementation needs silent/background notifications; it is not required for ordinary visible notification delivery.

## Notifications: external setup required

The Capacitor iOS push plugin emits an **APNs device token**, not an Android FCM token. AppDelegate forwards registration success/failure to the plugin. The hosted client registers iOS devices with `POST /rider/devices`, `platform: ios`, `provider: apns`.

The backend must confirm its APNs sender implementation, production/sandbox selection and `com.aho.driver` topic. Give the backend programmer the Apple Team ID, APNs Key ID and `.p8` key through a private channel only. Never commit the key. A Firebase plist alone does not convert this native APNs implementation into FCM. If backend delivery uses FCM only, coordinate and implement the FCM/APNs bridge before declaring iPhone push ready.

## Upload to App Store Connect

1. Create or select AHO Driver with bundle identifier `com.aho.driver` in the correct Apple account.
2. Set Version and Build to unused values; select **Any iOS Device (arm64)**.
3. Product → Archive; in Organizer choose Validate App, then Distribute App → App Store Connect → Upload.
4. Wait for processing; test through TestFlight on a physical iPhone.
5. Complete listing, screenshots for supported devices, support URL, privacy disclosures and reviewer access before Submit for Review.

Privacy policy: `https://www.aho-eg.com/privacy/driver`.
Account deletion page: `https://www.aho-eg.com/delete-account`.
Verify both public pages and actual in-app account deletion behavior before submission. Request review credentials from the project owner privately; they are deliberately not stored in this repository.

Complete App Privacy based on actual server collection, retention and SDK behavior: location, account/contact data, document/photo uploads and operational/financial records as applicable. Do not infer declarations solely from permission strings. Do not claim background location tracking unless implemented and tested. Review App Store requirements for minimum functionality; packaging a hosted app does not guarantee acceptance.

## Required physical-device acceptance

- Cold launch and all hosting redirects remain inside the app; no external browser at startup.
- Registration OTP and password-reset OTP arrive in a real mailbox; invalid codes are rejected.
- Real sign-in opens the driver home; reopen after force-close preserves valid credentials; temporary network failures do not erase the session.
- Camera/document uploads, pending review, administrator approval and order acceptance work against the live backend.
- Push arrives in foreground, background and after closing the app; tapping it opens the correct order. Test production APNs through TestFlight, not just sandbox.
- Back navigation, keyboard, safe areas and legal/support screens work on iPhone and iPad.
- Verify offline cold launch and recovery; native offline behavior must be tested on iOS separately from Android.
- Validate account-deletion request and any documented cancellation/retention behavior using a test account.

## Verification status

Source/configuration checks were performed; no macOS/Xcode build, signed IPA, physical iPhone run or APNs delivery has been completed in this environment. Apple signing, backend APNs configuration, TestFlight tests and store submission are the receiving programmer's remaining work. Android AAB/APK files are not iPhone deliverables.
## 2026-12-19 — Background delivery tracking

- New Swift package: `@capgo/background-geolocation` (already listed in `ios/App/CapApp-SPM/Package.swift`).
- `Info.plist` gained `UIBackgroundModes` → `location` and `NSLocationAlwaysAndWhenInUseUsageDescription`.
- In Xcode enable **Signing & Capabilities → Background Modes → Location updates**, then archive a new build. Tracking runs only while a delivery is in progress.
