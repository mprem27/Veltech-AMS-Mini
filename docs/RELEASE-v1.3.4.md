# Veltech Mini AMS v1.3.4

This release updates the shared web/Android interface while preserving the original logo, package `in.velstudents.veltechams`, database bindings, permissions and university authentication. Campus and academic service implementations are unchanged from v1.1.3. No production deployment or publication was performed.

## Community navigation

Home, Search, Create, Reels and Profile now appear in the Community header, above Stories on the feed. The original campus bar remains visible on normal Community pages: **Home, Academics, Events, Community, More**. Community stays selected while visiting related search, member, story and reel pages. Academic subpages select Academics rather than leaving the navigation without a selection.

The Reels page uses an embedded, scrollable player region. It retains both navigation bars and does not mark the rest of the application inert or trap focus. Video allocation remains limited to the active reel and its neighbours. Explicit fullscreen viewers, camera screens and modal sheets retain their focused presentation when opened by the user.

## Posts and reels

Inline reels now have an author avatar/name, profile link and options menu above the media. The video frame uses a 9:16 portrait ratio, followed by like/comment/share/save actions, counts and caption. Author/caption text is no longer painted over the feed preview. Comment buttons open the existing comment panel directly. Fullscreen viewing remains available.

Photo posts retain the author/options row and place media captions below the actions and counts. Portrait/original feed frames use 4:5, with explicit square and landscape frames for those creator choices. Multi-photo paging, source files, text overlays, filters and rotation remain supported. Text-only posts keep their normal body. Home reel thumbnails no longer substitute an unrelated image when a poster is absent. Like colours are consistent between photos and reels.

## Login and updates

The login form no longer shows step numbers, university-verification headings, the automatic-sync explanation or static outage notices. It retains username, password, the actual CAPTCHA when requested, remember-connection preference and the required student-developed application acknowledgement. Technical service failures use a simple retry message. Server authentication and the v1.1.3 guarded outage access rules are unchanged; removing text does not bypass verification.

The installation link is hidden in the native Android app and standalone browser app. A regular browser cannot reliably infer whether a separately downloaded APK was installed, so downloading a file is not treated as proof of installation.

Android update prompts require a known installed version of the correct package and a strictly higher available version code. Current, newer and unknown installed versions are not told that an update exists. A confirmed older installation can see an update before login. Later and accepted-installer dismissal are attached to the device installation, so signing in or switching accounts does not immediately repeat the same prompt.

## Build and acceptance

The delivery includes full source, built web assets and the test-signed `android/out/veltech-ams-mini-v1.3.4-preview.apk`, version 1.3.4 / code 20324. The tracked production signing configuration and keys were retained. A production-compatible update needs the original private signing key and a version code greater than the APK currently distributed.

See `VERIFICATION.md` and `evidence/v1.3.4/verification.json` for current checks. Browser visual review could not start because Computer Use timed out. CSS cascade, React rendering, navigation, login, update and Android policy tests do not establish physical-phone visual/FPS acceptance. Live college data and production push/provider behaviour still require operator testing.
