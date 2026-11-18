# Veltech Mini AMS v1.2.3

This release repairs academic report traversal and adds a shared campus media editor while preserving the existing React/Android architecture, package ID, logo and stored user data.

## Academic synchronization

- Read bounded, discovered table pages and ASP.NET GridView pagination; use fresh validation state before the next page or semester. Submit unloaded current reports rather than marking their dropdown selection complete.
- Read additional test, assignment and lab columns and their explicit maximum marks. Use a source-labelled numeric date format without guessing ambiguous unlabelled dates. Keep source semester/report/attempt identities separate.
- Continue pending history within the retained background job, rotate unread modules first, and accumulate ancillary modules across passes. Store successful rows progressively; mark unsupported/incomplete source pages instead of claiming completeness.
- Coalesce identical in-flight owner-session GETs. Reduce cumulative academic document writes while keeping the first usable data and final checkpoint immediate.
- Preserve confirmed marks/grades when later source pages contain placeholders; preserve zero. Merge complementary columns despite harmless source metadata/numeric formatting differences, while retaining genuine conflicting attempts separately.
- Secondary results follow safe approved redirects, login state, table pages and linked history with bounded read-only concurrency. Stream parsing avoids retaining the entire history HTML. Identity fences, durable per-student leases, a deadline including queue wait, fresh persistence reads and saved Academic-node routing protect concurrent updates.

Primary AMS CAPTCHA remains mandatory. University logout, session expiration and outages still require real reconnection. Secondary published results do not replace AMS-only attendance, timetable or internal assessments. Limits remain explicit: source document/page/time budgets, 4,000 retained academic rows, bounded background continuation and a two-minute minimum automatic primary refresh. This is not one-second full-portal scraping or a guarantee that an uninspected university layout is supported.

## Campus media and Android

- Posts, reels and stories share up to eight independent draggable text/emoji layers. Font, color, size, text style and keyboard movement use normalized positions across phone and web previews and published content.
- Media preview remains visible while a separate tool tray scrolls. Filter/frame and text/sticker tabs, photo filter thumbnails, rotation/fit controls and existing multiple-photo uploads remain available.
- Story camera has a full preview, photo/video mode, shutter/record state, gallery shortcut, grid and camera flip. Photo framing is cropped consistently; front-camera captures match the mirrored preview. Permission denial retains an explicit gallery/system-camera route.
- Story viewer retains progress, tap navigation, hold-to-pause and sharing. Authors have a visible Seen by button and paginated viewer sheet; other students cannot fetch the viewer list. Archived stories preserve author-only viewer access. Late viewer responses are aborted on account/story changes; background/options pause viewing progress.
- Clean stories/posts/reels publish automatically after successful model checks. Every new text layer is included in fast screening and the ML worker; suspicious or incomplete checks do not become public. Existing private moderation deployment must be enabled.
- Android recovers a released renderer automatically once per minute, preserves the app route/cold-start distinction and pending system-camera recovery, and offers a readable manual fallback if failures repeat. No routine resume reload or production signing change was introduced.

## Delivery and limits

The ZIP includes complete source, built web assets, a test-signed preview APK and merge/run instructions. No production deployment was performed. Real university record completeness, physical-phone camera/low-memory/notification behavior and final visual layout require staging/device checks; see the verification report. The interaction improvements preserve campus branding and do not claim an exact replica of another product.
