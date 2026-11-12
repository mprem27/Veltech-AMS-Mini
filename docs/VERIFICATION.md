# Verification - 2.1.1

Checked locally on 12-13 November 2026. This is build and regression evidence, not production acceptance.

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Frontend | 471 | 0 | 0 |
| Campus API | 437 | 0 | 0 |
| Academic service | 241 | 0 | 1 |
| Android helpers | 27 | 0 | 0 |

Total: 1,176 passed, plus ten academic subtests. The optional original exam-reference PDF fixture was not mounted and remains explicitly skipped. Python emitted nine dependency/deprecation warnings; none were test failures. Tests used isolated local databases and fictional identities.

## Regression coverage

- Rolling idle session renewal after successful reads, no renewal from status polling, absolute maximum lifetime, owner locks and cancellation.
- Concurrent slow report forms, independent internal/test budgets, partial record retention, complementary marks, conflicts, content-only revisions and source dropdown terms.
- Exact semester ordering and explicit regulation-based season mapping, grade scale scope, unpublished values and source provenance.
- Secondary source ownership, same-site redirects, conservative labelled table parsing, identity mismatch rejection and password-free requests. Admin/operator URL control, CSRF, audited changes and primary-source precedence.
- Closed-app source polling requires an opted-in device and valid session; per-owner admission throttles reads. Push token privacy, account-switch cancellation, sign-out revocation, idempotent outbox and private academic notification authorization.
- Saved encrypted AMS passwords, CAPTCHA-only reconnect, no password in responses, staff recovery, sanitized HTML mail, private attachments, reviewed document import and recoverable exam history.
- Existing social, publishing, calendar scope, notification read/delete, offline cache isolation and native bridge/export controls.

## Browser checks

The production frontend ran against the real campus API with disposable fictional accounts. Academic-service responses were controlled fixtures; no real AMS login, student result or outgoing email was used.

Verified Home subject attendance, today's classes, top Sync now and official links; one login form; on-page CAPTCHA-only reconnect with zero password inputs when saved credentials exist; all eight source terms in Winter/Summer chronological order; and regulation references/manual grading fields. At nominal 390px and 320px phone viewports, all term controls were visible and document width did not exceed the available viewport.

A student had a read-only source control. The AMS operator saved the configured secondary URL and saw confirmation. The unnecessary operator academic-link warning was fixed and checked again. Notification search/count filters and admin posts/reels navigation remained present. The final browser log contained no warnings or errors. The last dependency-only rebuild used the same product source; it was validated by tests and native asset comparison.

Evidence PNGs under `docs/evidence/v2.1.1/` use fictional data. Browser checks do not establish real university access or physical-phone behavior.

## Build and archive

Vite/PWA and the actual Gradle APK build passed. APK Signature Scheme v2 verified. Package `in.velstudents.veltechams`, versionName `2.1.1`, versionCode `20310`, minSdk 24, targetSdk 36. It is a test-signed preview, targeting `https://app.veltech-mini-ams.me`; it needs the updated backend there.

The final APK build metadata, bundled web bytes and original full-logo SHA-256 are checked by the delivery packaging script. The approved logo remains `6574f2c3970ef3487dfdc154edb14c243cac9a6a2fea590794df70150e6f8154`. No replacement logo was generated. Source/web ZIPs have CRC checks, the expected project root/version and excluded dependency/private/signing/database paths. The source ZIP includes the preview APK and a run guide, and requires dependency installation/build for development. Delivery checksums are provided separately.

## Dependency review

The campus and frontend `npm audit --omit=dev` reports contain zero known runtime vulnerabilities at verification time. Compatible campus patches, the frontend follow-redirects patch and Vite 8.3.8 were applied. The [official Vite advisory](https://github.com/vitejs/vite/security/advisories/GHSA-4w7w-66w2-5vf9) documents one affected development-server path.

The full frontend audit still reports six build-time dependency advisories: two low and four moderate through `workbox-build`, `vite-plugin-pwa`, `glob`, `minimatch`, `deepmerge` and `@rollup/plugin-node-resolve`. npm proposes a breaking PWA downgrade; it was not applied automatically. No high or critical advisory remains in that audit. Use the production build for deployment; the Vite development server remains bound to loopback. An audit is a snapshot of known advisories, not a security guarantee.

## Acceptance still needed

No real AMS student account, private secondary result page, production deployment/load test, Firebase provider send, physical Android phone or original release keystore was available. The public secondary login form was inspected over HTTPS; private-page support was checked only with controlled responses. Unsupported pages retain existing records and report unavailable. Tests cannot guarantee every future university layout or every student's unpublished records.

Source renewal cannot prevent official university cookie expiry or remove university CAPTCHA. AMS remains necessary for attendance/timetable/internal reports; the secondary source is for supported published results only. Progress checks can run every second, while source admissions retain a two-minute minimum.

Immediate phone delivery requires the Firebase configuration in [RELEASE-v2.1.1.md](RELEASE-v2.1.1.md#phone-alerts-when-closed). Without it, Android's existing fifteen-minute inbox job is the fallback. Play services, network, notification permission, signed-in sessions and battery restrictions affect delivery; force-stop pauses app work. Production in-place upgrades require the original release signing key. Real-phone login, delivery, sound, export and update acceptance must be completed before distributing a release.
