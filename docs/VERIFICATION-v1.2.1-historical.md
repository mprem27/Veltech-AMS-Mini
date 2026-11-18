# v1.2.1 verification

Recorded 17 November 2026, Asia/Calcutta, on isolated branch `codex/v1.2.1-captcha-academics-moderation` against base `89dea67`.

| Current full suite | Tests | Passed | Skipped |
| --- | ---: | ---: | ---: |
| Frontend | 556 | 556 | 0 |
| Campus API | 506 | 506 | 0 |
| Academic | 272 | 271 | 1 |
| Android policy/bridge/tooling | 27 | 27 | 0 |

**1,360 passed, one optional user-PDF fixture skipped, zero failures.** Current runtime npm audits for frontend, Campus and Android each reported zero vulnerabilities. These are advisory checks, not a security guarantee or a scan of all development tooling.

Tests cover CAPTCHA text/image parsing, cookie-owned one-use challenges, mandatory primary verification and repeated rejection without authentication; option values behind duplicate semester labels; additional assessment columns and source identity storage; published percentage punctuation and chronological terms; reel-menu save/report actions; measured Android download feedback; private moderation, video limits, ownership, posting restrictions, review concurrency and idempotent notification retries. Existing academic, account/session, role, media privacy, feed and native regressions also ran.

Production web and Android builds succeeded. Android package `in.velstudents.veltechams`, version 1.2.1 / code 20325, min SDK 24 / target 36. Signature verification passed using the test certificate. All **184 web files** matched their APK copies byte-for-byte. The original logo and retained production configuration matched the v1.3.4 workspace bytes. Current APK hashes, signature/badging, test logs and audit JSON are in `evidence/v1.2.1`.

The archive contains the full source, built web files, run guide and test-signed preview APK. The export validates APK/web coherence; final archive validation checks CRC and every manifest hash. A production update needs its original signing key. No live deployment was performed.

The test video-duration probe is synthetic: ffprobe is not installed here, and must be available on each Campus upload host before video uploads can work. Unreviewed student posts/reels stay private; no automatic image/video classifier is configured. Human review is required by default.

Direct public AMS access returned HTTP 403 in this environment. No real university account was used, so full live record completeness and university availability remain acceptance checks. Secondary results authentication is unchanged. Browser visual review could not start because Computer Use timed out. Actual phone visuals/FPS, camera/Recents behaviour, closed-app provider delivery and production routing/load are not established by these tests. See `docs/CODE-REVIEW-v1.2.1.md` and `docs/UPGRADE-v1.2.1.md`.
