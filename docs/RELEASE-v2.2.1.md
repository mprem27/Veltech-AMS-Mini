# Veltech Mini AMS 2.2.1

This release improves the existing React/Vite community and Java Android shell. It retains academic tools, the original logo, the Android package ID, authentication and private data boundaries. It uses familiar social-app interactions; it does not implement every Instagram or LinkedIn feature.

## Community and media

- Community and Reels load 12 summaries at a time, with bounded, validated cursors and older-page retry. Comment threads load when opened. Appending a page preserves existing item positions, including when the next page contains a different media type.
- Photo posts support an ordered album of up to ten images. Swipe or use the accessible photo controls. Publish one video or an image album, not both. Every attachment is checked for ownership.
- The composer retains its filters, fonts and placement controls and adds filter strength, text alignment, text width and original/square/portrait/landscape display layouts. These are reversible display settings; uploaded originals are retained. The first photo is the cover and the current preview.
- Failed uploads retain the draft. A retry in the same composer reuses successful photo uploads. Leaving the composer cancels unfinished work before publication.
- The reel viewer mounts only the current and adjacent videos, while keeping stable scroll slots. Only the active reel plays. Off-screen and background media pause; leaving releases media sources. Gallery previews use posters rather than video players. New reels capture a poster when a preview frame is available; otherwise a placeholder remains usable.
- Existing optimistic like/save actions retain rollback, account fencing and failure messages. Stories release their current player on exit and pause when hidden.

## Campus publishing and moderation

Authorized publishers can enable **Official campus announcement** with the Campus audience. This explicitly permits active campus users to read the publication even when its administrator has a private social profile. Ordinary private and follower-only publications retain their existing access rules. Students cannot enable official publication by altering a request.

Management now has an operations overview with scoped metrics and report triage. Community moderation can filter content by post/reel and image/video/text. The report queue supports status, content type, reason, date range and explicit text search, with 25 reports per page. Authorized reviewers inspect the reported caption/media before recording a decision. A second concurrent review is rejected instead of overwriting the first. Review notes stay internal; the reporter receives a generic outcome notification and can view their own report statuses in Notifications. Existing provider configuration is still required for phone push.

## Academic correction

A primary published grade previously suppressed a whole secondary row for the same course and semester. That could hide an internal or assignment mark that existed only in that row. The merge now preserves complementary assessments while primary published grades and explicit assessment values, including zero, win conflicts. Explicitly different examination attempts remain distinct.

Partial updates also retain missing previous assessment fields and their maxima, labelled as retained from an earlier AMS sync. Nested report rows no longer fail deduplication. Placeholders remain unavailable; no missing mark is invented. Existing chronological semester/year controls, administrator regulations, encrypted offline cache and source timestamps remain.

The secondary portal supplies only fields it actually publishes. It cannot replace AMS attendance, timetable or unpublished internal marks. Valid sessions are reused; university CAPTCHA requirements remain enforced.

## Android

The Java WebView architecture, package `in.velstudents.veltechams`, original logo and signing setup are retained. Native presentation uses dedicated community styles and accessible switches for binary settings. Back closes the top comments/dialog/reel before navigating away. Native pause explicitly stops media. Existing secure storage, downloads and notifications remain in place.

No new runtime library was needed. See [the implementation plan](BUILD-PLAN-v2.2.1.md) and [performance evidence](PERFORMANCE-v2.2.1.md) for the decisions on WorkManager, Room, Media3, Coroutines and Baseline Profiles.

## Build and upgrade

The source and preview are version **2.2.1**, Android versionCode **20312**. The separate `android/config.v2.2.1-preview.json` builds a test-signed local APK with the existing package ID. Production `android/config.release.json`, deployment files, environment templates and private keys were not changed. Its retained production version remains 2.2.0/20311 deliberately: do not accidentally publish that configuration as the new version.

The preview contains bundled web assets but connects to the existing configured HTTPS service for accounts and data. Matching backend changes must be deployed before students can use new endpoints. Nothing was deployed or published. An in-place production app update requires the original signing key and an approved production version/configuration update. Do not uninstall a production installation to test the preview if its local data must be preserved; use a separate test device/profile.

Use [the run guide](../README-HOW-TO-RUN.md). Preserve database volumes and existing encryption keys when upgrading. New album/appearance/report fields are additive; no user database migration or destructive cleanup is included.

Local regression and build checks are recorded in [verification](VERIFICATION.md). Real AMS account comparisons, background push on a physical phone, frame timing, memory profiling and production load acceptance remain operator checks before student release.
