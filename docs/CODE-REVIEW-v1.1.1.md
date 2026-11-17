# Code review — v1.1.1

Reviewed the existing React/Vite, Campus Node/Mongoose, Academic FastAPI and Java WebView architecture before changing it. Kept the original logo, data model bindings, application ID and production configuration. No framework migration or new runtime dependency was introduced.

## Findings addressed

| Finding | Change and regression coverage |
| --- | --- |
| Android activity recreation returned to Home and replayed the splash | Restore only a bounded, validated app route; native handshake distinguishes a cold start from restoration/document reload. Native and browser launch tests cover their separate policies. |
| External camera result could be lost with its JavaScript callback | In-app camera first; private pending camera metadata survives activity recreation. Recovery is restricted to the story editor and the same opaque account binding, with canonical file checks, a short expiry, a random token and 64 KiB chunks. |
| Camera streams could outlive the editor | Late permission results are stopped, tracks are released on changes/unmount/backgrounding, recording is bounded to 60 seconds/25 MB, and resumption is explicit. Tests exercise permission denial, stream release and backgrounding. |
| A camera draft could be lost or overwritten by an older async save | Owner-associated AES-GCM metadata/media, non-extractable keys, expiry, per-save revisions, logout fencing and media encryption reuse. Tests check raw ciphertext, account isolation, publication removal and concurrent saves. |
| Suggestions used a cached people list; a broad recommendations fetch would duplicate feed work | Added an authenticated, bounded member-only endpoint using public social fields. Private/inactive/followed accounts stay excluded. |
| A feed reel reaction did not update the viewer's parent state | Reconcile through the parent and retain the existing optimistic rollback controller. Grid previews stay thumbnails; only explicitly enabled feed previews allocate visible video. |
| Admin views exposed opaque portal account fields | Central verified-mailbox presentation, readable default usernames and safe generated-name migration. Existing email/academic identity binding is preserved, with no email-based account merge. |
| A fresh student login could fall back to a cached app verifier during an AMS outage | Removed that fallback and blocked the alternate local-password endpoints for portal-only students; sign-in must obtain upstream verification. Reconnection for an already signed-in owner remains available. Tests cover outage, logout, friendly username routing, CSRF and account mismatch. |
| New event answers needed input, race and access protections | Shared schema validator, strict field IDs/options/lengths, required-answer checks, private snapshots, revalidation during capacity reservation and rollback on a changed form. Tests cover invalid input, idempotency, capacity and unauthorized reads. |
| Admin feedback topics were fixed in code | Added a support-permission-protected editor/API with bounded unique topics, preserved historical labels, audited updates and existing submission rate/idempotency checks. |
| Phone registration could complete after switching accounts | Abort/fence every asynchronous registration step; reset visible connection state per owner. Tests hold the permission prompt while switching accounts and confirm no token is registered for the next account. |
| Long phone tables obscured individual credit/result values | Added mobile card renderings using the same source rows, while keeping desktop tables and exports. No new mark or credit calculation is inferred. |

## Native technology decisions

The existing shell already owns notifications, secure Android boundaries, downloads, sharing and periodic jobs. React retains academic screens and social feeds. WorkManager, Room, Media3, Compose, Coroutines and Baseline Profiles were not added without device measurements showing a benefit; adding them all would increase the maintenance surface. The current video residency tests and in-app camera lifecycle fix address identifiable problems within the current architecture.

## Limits

Compilation, unit/integration tests and dependency advisory checks do not establish physical-phone performance, live AMS correctness, production deployment security or notification delivery. Browser interaction testing was stopped by Computer Use because it could not reliably verify the current URL; no alternate browser automation was used. Review the release verification and perform the real-device pilot before publishing. No application can be guaranteed impossible to compromise.
