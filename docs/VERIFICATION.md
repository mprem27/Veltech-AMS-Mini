# Verification — 2.1.0

Checked on 12 November 2026. This describes the current local release checks, not a production rollout.

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Frontend | 466 | 0 | 0 |
| Campus API | 427 | 0 | 0 |
| Academic service | 233 | 0 | 1 |
| Android helpers | 27 | 0 | 0 |

The optional original examination-reference PDF fixture is not mounted and remains explicitly skipped. The academic run also passed ten subtests. Isolated local test databases and fictional identities were used. A Windows sandbox initially prevented loopback access and privileged symlink fixtures; the service suites were rerun with local QA database access, and directory-link fixtures now use Windows junctions. Assertions against escaping links remain in place.

## Regression coverage

- Returning AMS verification, upstream-only password changes, unavailable-source fallback, owner/CSRF checks and independent app/source session lifetimes.
- Encrypted optional remembered credentials; no password returned to the client; CAPTCHA-only reconnect; ciphertext user/principal binding; deletion and missing-password fallback.
- Staff reset proofs and revocation; institutional student guidance; blocking student resets even with an older issued proof.
- HTML sanitization and text fallback; safe labelled links; private attachment validation/ownership; idempotent per-recipient delivery; bounded bytes forwarded through SMTP and Brevo without file/URL access.
- PDF/spreadsheet/Word import validation; explicitly printed metadata; preview before saving; staff corrections retained when attaching an original; empty/failed imports retain drafts.
- Bounded scan rendering, OCR word/line parsing, session times, page limits and unavailable-recognizer handling. PDFium rendering was exercised locally; OCR output fixtures used a controlled recognizer. A real Tesseract scan run and a rebuilt Docker image were not exercised on this Windows host.
- Calendar archive/history and uniqueness-slot reuse; inactive records excluded from student policies; examination permissions, publication conflicts, withdrawal and retained history.
- Academic year/session labels, unpublished marks, GPA source boundaries, offline cache isolation, notification settings and native update/transfer policies.

## Browser checks

The real production frontend was opened with the real campus API and disposable fictional accounts. Its private academic-service responses were controlled local fixtures; no real student login or live university data was used.

Verified: one sign-in form; Home showing subjects and today's classes without expansion; top Sync now; an in-place reconnect dialog containing CAPTCHA and no password input when remembering is available; admin publishing navigation; sanitized HTML preview without execution of its test script; PDF draft autofill before creation; and institutional student password-reset guidance without sending email.

The Home layout was inspected at the default desktop size and at nominal 390px and 320px phone widths. Document width did not exceed the available viewport. The final Sync now text is visible on mobile. The bundled Manrope font was confirmed in computed styles. No browser warning or error remained in the final page log. Evidence uses clearly fictional records.

## Build and archive checks

The production Vite/PWA build and actual Gradle Android debug build passed. The SDK verified APK Signature Scheme v2. The package is `in.velstudents.veltechams`, versionName `2.1.0`, versionCode `20309`, minSdk 24, targetSdk 36. The archive is test-signed, not signed with the missing original release key.

The APK's build metadata reports 2.1.0. All 182 shared web files included in the native bundle matched the final frontend output byte for byte. The approved full logo's SHA-256 remains `6574f2c3970ef3487dfdc154edb14c243cac9a6a2fea590794df70150e6f8154` in the source and APK. PNG centre artwork includes the full emblem; no replacement logo was generated.

Source and web ZIPs are checked for CRC integrity, expected project root and version, the included APK, and excluded dependency/private/signing/database paths. The delivery manifest includes file sizes and SHA-256 checksums. Source archives intentionally require dependency installation and a build; they do not bundle node_modules or private deployment configuration.

## Acceptance still needed

No real AMS account, production deployment, production load test, real outgoing mail delivery or physical Android device was exercised. Neither the Home of Veltech listing nor its policy establishes CAPTCHA-free access. The official university remains responsible for authentication challenges and data availability.

The APK requires the updated backend at its configured HTTPS origin. A production upgrade of an already installed app needs the original signing key. Phone acceptance should check login/storage, foreground and periodic background notifications, Android channel sounds, battery restrictions, file saving and app updates. Background jobs have Android's fifteen-minute minimum and may be delayed; force-stop pauses them. This release does not claim second-by-second source scraping or uninterrupted background refresh.
