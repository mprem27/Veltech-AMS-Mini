# Veltech Mini AMS v1.1.1

This update builds on the sanitized local v1.1.0 source. The Android package remains `in.velstudents.veltechams`; the preview uses version code **20321**. The supplied logo is unchanged, including the complete calendar emblem.

## Student experience

- Community has a compact phone header, a dedicated five-action bottom bar, avatar story circles, horizontal people suggestions and actionable feed reels. The campus back action returns to academic tools. Desktop keeps the wider workspace.
- Member suggestions have their own small endpoint instead of loading full post/reel recommendations just to show people. Suggestions exclude the current user, accepted follows, private accounts and inactive accounts. Reasons use public social profile information; no academic records train a model.
- Reel likes/saves reconcile with the parent feed and roll back on failure through the existing reaction controller. Grid thumbnails do not create video players. Feed previews load while visible; the full viewer retains only the current and adjacent players.
- Post/reel options and reporting open as a bottom sheet on phones, with focus management, Escape/Android back handling and explicit reason choices. Stories have a share-link action; recipients still need permission to view the story.
- Story Camera captures photos and videos inside the app where supported. Video mode requests microphone access only when selected. Tracks stop on exit or backgrounding; Resume camera is explicit. System photo/video capture remains a fallback.
- Story drafts use account-scoped AES-GCM encryption in IndexedDB. Repeated caption/layout edits reuse the encrypted media bytes. Publication, logout and account changes fence pending writes. Native camera recovery checks the owner, route, token, file location and size before transferring bounded chunks.
- Android activity restoration keeps the current route and skips the opening animation. An ordinary resume or document reload does not replay it. A fresh native activity launch still shows the original staged logo. A browser tab shows its opening once per tab session.
- Credit and result details use phone cards with readable fields and grades. Desktop tables and exports remain available. Source records, semester ordering, missing marks and calculation provenance are retained.
- Settings use actual switches for binary preferences and visible choices for other settings. Device permissions explain their purpose. Phone delivery shows connection/setup status and links to Android sound settings.

## Account and staff controls

- Verified student email is presented as `vtu…@veltech.edu.in` consistently in student/admin views. The internal academic-link email stays unchanged. New students receive a short-name_VTU username; generated old names migrate after successful AMS verification when available. Custom usernames are preserved and collisions are handled without merging accounts.
- Fresh student sign-in always contacts AMS. It no longer grants a new workspace session using the old cached-password outage shortcut. The university controls whether CAPTCHA is required. Existing signed-in sessions can still use authorized saved credentials for reconnection.
- Administrators with support access can edit feedback topics. Old submissions retain the topic label they were submitted under.
- Event managers can add up to 12 registration questions: short/long answer, choice or confirmation, with required flags. The same validator runs in the browser and API. Tickets retain question/answer snapshots; event operations displays them to authorized staff. Seat capacity, idempotency, payment verification and private ticket rules remain enforced. A form change during reservation rejects the stale form and releases its seat.
- Responses now include CSP, Permissions Policy and resource isolation headers; production secure-cookie deployments also receive HSTS. Existing CSRF, access checks, rate limits, upload validation and native origin restrictions remain in place.

## Delivery and acceptance

The full ZIP contains source, compiled web files, the test-signed APK, run guide and verification/code-review documents. It excludes dependencies, private environment files, databases, uploads and signing keys. It is not deployed automatically. Deploy the matching backend and web build before distributing an APK to students.

The APK is a preview, not a production-signed in-place update. Use the retained original private key for a compatible production update. Firebase/VAPID credentials and a physical phone pilot are still required to verify background notification delivery. Live AMS records and CAPTCHA behavior need a real student session; no CAPTCHA bypass or uninterrupted university session is promised.
