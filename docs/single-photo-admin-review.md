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

Frontend single-image capture, upload serialization, retry queue and dashboard controls can be tested locally. Actual storage, cross-dashboard visibility, administrator permissions and activation require the external backend deployment and an authorized live admin session; these have not been verified by local intercepted-response tests.