---
name: aho-driver-engineering
description: Use when changing AHO driver screens, operational configuration, or handing off dashboard integration to the external AHO backend; requires the requested changes and access to the relevant project.
---
# AHO Driver engineering

1. Read project memory and AGENTS rules, then trace each request to the driver app, native shell, or external dashboard. Mark external work as pending instead of presenting it as complete.
2. Reuse current AHO auth and API contracts. Extend an existing config payload with a documented contract rather than inventing admin endpoints or credentials.
3. Separate registration geography from operational assignments. Preserve actual server identifiers and historical financial records.
4. Keep policies and support conversations within the app. Confirm contact details; never present a locally saved support or financial action as server-confirmed.
5. Subscribe screens to config changes so an asynchronous dashboard update does not leave memoized salaries or campaigns stale.
6. Test every changed business rule with concrete values, then verify the central flow on a real authenticated account when available. Label intercepted-response tests separately.
7. Deliver an MD handoff for unavailable external dashboard changes, with units, payloads, authorization expectations and acceptance checks. State which phone/store checks remain unverified.