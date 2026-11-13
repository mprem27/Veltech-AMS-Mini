# v2.2.1 implementation plan

Branch: codex/v2.2.1-community-performance. Baseline: delivered v2.2.0, imported as a local Git baseline because the delivered source archive had no Git history.

## Inspection findings

- React/Vite runs in the existing Java WebView shell. Native security, notifications, downloads, file handling, back behavior and lifecycle hooks already exist. Authenticated workspace caching is encrypted and scoped to its verified owner in IndexedDB.
- Like/save optimistic updates already have a controller with rollback and account fencing. Preserve it.
- /feed reads up to 100 records from each of two collections and populates all comments; /reels returns an unpaged list. The frontend loads feed/reels plus recommendations, and renders every entry.
- ReelViewer pauses inactive videos, but mounts a video for every loaded reel and requests inactive metadata. Stories already render their current media.
- Academic payload merging suppresses an entire secondary row when a primary grade exists for the same course/semester. A secondary internal mark can disappear. Partial result replacement can also discard previous assessment fields.
- Admin publications inherit account privacy; no explicit server-approved campus announcement contract guarantees campus visibility.
- Moderation reports contain metadata only, have limited filters, and review writes can overwrite an already reviewed report. Existing student reporting and moderation notification hooks are present.

## Priorities, affected files and acceptance

1. Results reliability: services/academic/app/routes/campus.py, services/academic/app/services/ams/storage.py and a focused merge helper; MarksDashboard provenance. Preserve primary values, secondary assessment fields, exact attempt/session distinctions and partial data. Add fixture regressions; private live university layouts remain an acceptance limit.
2. Bounded social loading: cursor services and /feed,/reels page endpoints, Feed/Reels controllers. Fetch 12 items per page, omit embedded comments in summaries, avoid redundant recommendation payloads, append without reshuffling existing items and fence account changes. Compare payload sizes for fictional fixtures.
3. Bounded video lifecycle: ReelViewer and media policy helper. Keep layout placeholders, mount active and adjacent media only, pause/release on visibility/unmount, data-saver-aware next preload. Measure mounted players for 100 reels (baseline 100; target at most 3).
4. Publishing: preserve filters and text editor, add alignment/filter intensity/crop controls with shared persisted validation. Admin campus announcements must be server-authorized and visible to all active campus users; private/follower posts keep their existing rules. Add ownership/privacy tests.
5. Professional admin overview and moderation: scoped counts, triage layout, type/reason/status/date/search filters, bounded queues, authorized reported-content inspection, review concurrency and reporter outcome notification. Keep notification provider/session requirements.
6. Android presentation/navigation: dedicated native-shell presentation using the existing runtime detection, larger touch targets, bottom controls, accessible toggles, keyboard/safe-area behavior, differentiated community surfaces. Preserve package ID, signing compatibility and native shell.
7. Verification and delivery: regression suites, web build and local test-signed APK build only; no upload, publication, deployment/signing/environment changes. Preview version config is separate from the retained production config. Include source ZIP, guide, patch/commit history, evidence and measured results. Never describe fixture timings as real-phone performance.

## Android technology decision

- WorkManager: defer source-sync worker migration. Existing server/FCM delivery and native executors are implemented; workers cannot remove university CAPTCHA or guarantee per-second background execution.
- Room: defer. Existing owner-scoped encrypted cache meets the immediate need; a second store adds consistency/migration risk without measured benefit.
- Media3: defer until a physical-device comparison demonstrates that bounded WebView video playback is insufficient.
- Coroutines: defer a Kotlin migration; the current Java executors perform bounded bridge work.
- Baseline Profiles: document a physical-device profile/benchmark follow-up. No fabricated profile or unmeasured startup claim.
- Compose, Paging 3, RecyclerView, Coil/Glide and ViewPager2: no new native screen/player is required by these fixes, so retain React and browser/native caches.
- Android Keystore: inspect and retain existing secure storage boundaries; do not export or replace keys.

Public release acceptance: original signing key, real AMS account comparisons, Firebase delivery and physical-phone/frame/memory tests remain pending. Local builds and regression fixtures can verify logic, bounded DOM/media counts and payload size, not universal completeness or Instagram-level frame rates on every phone.
