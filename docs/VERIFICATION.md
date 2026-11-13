# Verification - 2.2.0

Checked locally on 13 November 2026. This records local regression and build evidence; production acceptance is still required.

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Frontend | 482 | 0 | 0 |
| Campus API | 454 | 0 | 0 |
| Academic service | 253 | 0 | 1 |
| Android helpers | 27 | 0 | 0 |

Total: 1,216 passed, plus ten academic subtests. One existing optional exam-reference fixture was not mounted. The academic suite emitted nine dependency/deprecation warnings. Tests used isolated local databases and fictional identities. After the final larger planning-request limit, the eight planning/history integration tests were repeated. After the final community swipe coordination fix, the frontend suite was repeated.

## Covered behavior

- Existing owner/session/CSRF/publishing controls, posts/reels, attendance, grading rules, semester ordering, notification isolation, offline storage, imports and Android bridge/release guards.
- Encrypted remembered-password renewal, unchanged app-session identity, exact source owner checks, concurrent admission, CAPTCHA/password stop conditions, backoff, logout and removal of remembered credentials during a delayed renewal.
- Fair internal/test collection while grade reports are slow; partial retention; complementary marks versus conflicts; explicit assessment aliases including zero; stable content versions on unchanged records.
- Automatic secondary checks after primary completion, manual-only restrictions, job progress and account cancellation, stale-attempt recovery, more than three linked history terms, foreign identity rejection and provenance. No AMS password goes to the secondary portal.
- Private calendar/training drafts, staff permissions and department scope, revision conflicts, archives, exact VTU matching, own-assignment projection, batch-filtered sessions, explicit times, holidays, instructional-break boundaries and date-specific exceptions.
- Personal completed-exam history removal preserves other students and the staff publication. Upcoming and unmatched exams cannot be hidden through that endpoint.
- CSV/XLSX parsing, formula/archive guards, roster labels, cropped repeat headers, retained uncertain IDs, exact printed dates and review requirements.

## Supplied reference documents

Both PDFs were scanned images without usable embedded text. They were rendered and inspected locally, then read using local Windows OCR. The calendar yielded seven dated milestone drafts. The 47-page training PDF yielded 1,261 editable assignment candidates, including three uncertain ID cells retained for correction. Counts do not establish that every OCR character or source row is correct. No IDs, times or name matches are invented. The Docker academic image includes Tesseract; its output on these two private files was not separately compared here.

Only count summaries are included in evidence. The PDFs and private roster previews remain outside the project/release archive.

## Browser checks

The production web build ran against the actual Campus API with disposable fictional accounts and controlled academic-service fixtures. No real university login or outgoing message was sent.

Verified student Home attendance by subject and today's classes, official portals and the planning link under More, private student training assignment/class display, admin calendar/training navigation, and file-preview/review/publication controls. A preview filled semester fields; an imported date was manually edited with its native control and the publication saved. Incomplete dates were rejected before the corrected publication. The admin training screen displayed its class and assignment count. The inspected final browser error/warning log was empty. The final community gesture-only fix was checked by the frontend suite/build after these browser checks.

At a nominal 390px phone viewport, the verified calendar had no document overflow (390px viewport, 375px document width). The override was reset. docs/evidence/v2.2.0/calendar-admin-mobile.png contains fictional data. Prior v2.1.1 screenshots remain historical evidence.

## Build, logo and deployment

Vite/PWA compilation and actual Gradle APK compilation passed. APK Signature Scheme v2 verifies. Package in.velstudents.veltechams; versionName 2.2.0; versionCode 20311; minSdk 24; targetSdk 36. This APK is test-signed and targets https://app.veltech-mini-ams.me; deploy the matching backend there. Production updates require the retained original private signing key.

Packaging compares every bundled assets/web file to the final frontend build, checks version metadata and adaptive icon resources, and verifies original full-logo SHA-256 6574f2c3970ef3487dfdc154edb14c243cac9a6a2fea590794df70150e6f8154. Source/web archives receive CRC, root/version, included-APK and private-file exclusion checks. Delivery SHA-256 checksums are separate.

Read-only npm audit --omit=dev reported zero known runtime advisories for frontend and Campus dependencies at verification time. Dependency versions were retained. This is not a security guarantee.

npm run release:check confirms matching build versions and reports the private origin, secure cookies, database, keys, bridge, adapter and JWT configuration as required in this source-only workspace. Firebase and mail remain unconfigured optional checks. No production secrets were created or included. Follow STUDENT-PILOT-v2.2.0.md for real AMS comparisons, production signing, HTTPS, provider delivery, load and physical-phone acceptance. These local checks do not establish CAPTCHA-free fresh login, complete data for unseen private layouts or closed-app notification delivery.
