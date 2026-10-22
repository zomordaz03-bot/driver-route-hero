# Single-photo manual review — AHO integration contract

The driver UI now captures or selects one personal image, with no automated face matching, head-turn challenge, quality rejection or attempt lockout. Registration continues normally with a pending-review notice. The external AHO backend must support the following change before live photo persistence can be confirmed.

## Upload (authenticated rider)

Keep `POST /rider/verification/selfie` multipart and bearer authentication. Accept:

- `reviewMode`: `manual`
- `sessionId`: unique submission ID; honor `Idempotency-Key: selfie-<sessionId>`
- `challenge`: `single_photo_manual_review`
- `confidence`: `0` (not a biometric verdict)
- `matchedDocuments`: `false`
- `fingerprint`: JSON with `captureMode: single_photo` and `capturedAt`
- `frames[neutral]`: exactly one image. Do not require right/left frames in manual mode.

Validate file safety, size and supported image encoding, but do not reject based on face quality or biometric assessment. Store privately, set the selfie document and verification file to pending, and return success only after storage. Never set `documentsVerified` or mark the identity approved on upload. Failed requests stay queued in browser memory until retry; a full app restart does not preserve the image.

## Admin dashboard

- `GET /admin/riders/verification?status=pending`: include newly submitted rider files.
- `GET /admin/riders/:id/verification`: return `selfieUrl` (authorized/signed URL), documents and decisions; do not require liveness results for manual submissions.
- `POST /admin/riders/:id/documents/:type/decision`: record document/photo approve or reject with reviewer identity and reason.
- `POST /admin/riders/:id/verification/decision`: authorized admin approval updates server `documentsVerified=true`; rejection keeps it false.
- Enforce admin authorization on every admin endpoint; driver authentication alone must not grant access. Do not trust client confidence, reviewMode, or a local verification snapshot as approval.
- Keep the app accessible while review is pending, while protecting actual order eligibility on the server. Notify the rider after the admin decision.

## Verification status

## Manual registration and order eligibility (required upstream change)

- Keep only account-access validation in `/auth/register` (usable phone/password, uniqueness and secure account creation). Accept rider name, national ID, governorate, area and vehicle as unverified review data in `/rider/register`; remove operational-zone membership checks and the `ZONE_UNAVAILABLE` rejection from administrative registration. Preserve exactly what the driver submitted for the admin, including blank/incomplete profile values, without inventing a hub or substituting a different area.
- Return a valid authenticated rider session and server `documentsVerified=false` after persistence; include the review file in the admin pending list. The driver can enter the shell while awaiting manual review. The UI communicates a 48-hour review window; no timer automatically approves the account. Admins contact the rider about corrections.
- Backend must reject pending drivers on `/rider/status` and `/rider/availability` for non-offline transitions, available-order feeds, atomic order acceptance and automatic/manual assignment. Enforce `documentsVerified=true` server-side; local controls are not authorization. Suppress new-order SSE and push fan-out to pending drivers.
- Only an authorized admin's decision may set `documentsVerified=true`. Profile reads must return this explicit field, not phone/email `isVerified`; the driver app polls it to pick up activation.
- Frontend cannot override existing upstream validation or prove dashboard persistence. Do not convert a failed rider registration into a successful account or strip rejected review fields to bypass it.

Frontend single-image capture, upload serialization, retry queue and dashboard controls can be tested locally. Actual storage, cross-dashboard visibility, administrator permissions and activation require the external backend deployment and an authorized live admin session; these have not been verified by local intercepted-response tests.