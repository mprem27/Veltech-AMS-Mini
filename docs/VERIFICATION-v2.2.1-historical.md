# Verification — Veltech Mini AMS 2.2.1

Local verification, 13 November 2026. This release uses the delivered v2.2.0 project as its baseline. No production deployment, release signing, private student login or real notification delivery was performed.

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Frontend | 493 | 0 | 0 |
| Campus API | 463 | 0 | 0 |
| Academic service | 259 | 0 | 1 |
| Android helpers | 27 | 0 | 0 |

Total: 1,242 passed, plus ten academic subtests. One optional exam-reference fixture was not mounted. See the [review findings](CODE-REVIEW-v2.2.1.md) and [measurements](PERFORMANCE-v2.2.1.md) for specific regressions and their limits.

## Browser verification

A built frontend used the real local Campus API, disposable fictional accounts and controlled academic fixtures. Verified a phone-width student dashboard and community view, a two-photo upload with portrait layout/filter/overlay, carousel navigation, and an authorized campus announcement visible without following a private administrator. A real test video played with the adjacent video paused. A fresh-origin check grew the feed from 12 to 24 items while preserving the original order.

The administrator overview displayed one pending report. Filtering by reason, inspecting its reported photo and entering an internal note moved the report from pending to reviewed. The completed review was visible in the reviewed queue. The inspected browser error log was empty. Screenshots are under evidence/v2.2.1. Subsequent backend hardening, direct report navigation and full-album inspection were checked by automated suites and a fresh build; physical-device tests were not performed.

## Artifacts

The Vite/PWA build and Gradle preview APK build passed. The test-signed preview uses package in.velstudents.veltechams, versionName 2.2.1, versionCode 20312. Production signing/configuration, deployment files, original logo and installed dependency versions are retained. The preview needs a matching backend deployment at the configured HTTPS origin for connected features. Original logo SHA-256: 6574f2c3970ef3487dfdc154edb14c243cac9a6a2fea590794df70150e6f8154.

Delivery verification compares the packaged APK byte-for-byte with the built APK, verifies APK signature and manifest, every bundled static web asset, archive CRC, version files, dependency lock entries and original logo. Source archives omit private keys, caches, database files and credentials. Checksums are supplied next to the ZIP.

The preview release check confirms web/Android version alignment and reports missing private production values in the source-only folder. Production readiness is not asserted: real AMS fields, FerretDB at production scale, TLS, signing, provider credentials, closed-app push and physical phones require staging acceptance. Keep existing database volumes, account secrets and encryption keys when upgrading.

A timing-dependent academic-link test initially failed under concurrent build load because its fixed delay did not guarantee the renewal had started. The regression now waits for the actual upstream bootstrap before changing the durable link; the owner conflict assertion remains intact.

Run instructions: [README-HOW-TO-RUN.md](../README-HOW-TO-RUN.md). Earlier tests and reference-document findings remain in [the historical v2.2.0 verification](VERIFICATION-v2.2.0-historical.md).
