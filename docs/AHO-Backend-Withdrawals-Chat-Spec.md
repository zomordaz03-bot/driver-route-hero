# AHO Backend — Rider withdrawals & order chat (driver app contract)

## 1. Rider withdrawals (shown in the admin dashboard)
- `POST /api/rider/withdrawals` (rider bearer, `Idempotency-Key`, `X-Reauth-Token`) body `{ amount (piasters), method: instapay|wallet|bank, destination, note? }` → `{ id, amount, method, destination, status: "pending", createdAt }`. Reject amount > available balance minus pending requests, or < 100 EGP.
- `GET /api/rider/withdrawals` → `{ items: [...] }` newest first.
- Dashboard: list/filter all requests; actions approve → paid (with transfer reference) or rejected (with reason); every change is written to the rider ledger and pushed to the rider.
- The app no longer stores requests on the phone: until the endpoint exists the driver sees "being enabled".

## 2. Order chat rider ↔ customer
- `GET /api/rider/orders/:id/messages` → `{ items: [{ id, senderRole: rider|customer|system, text, createdAt }] }`.
- `POST /api/rider/orders/:id/messages` body `{ text ≤ 500 }` (rider must be assigned to the order).
- Matching customer endpoints in the customer app (aho5); chat closes when the order is delivered/cancelled.
- Realtime event `order.message` on the rider stream + FCM to the other party.
- Phone exchange: rider order payload already includes `customer.phone`; the customer order payload must include the assigned rider's name and phone (`rider.phone`) while the order is active.
