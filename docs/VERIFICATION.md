# v1.2.7 verification — 19 November 2026

| Suite | Passed | Skipped | Failed |
| --- | ---: | ---: | ---: |
| Frontend | 600 | 0 | 0 |
| Campus API | 574 | 0 | 0 |
| Academic API | 332 | 1 | 0 |
| Android generator and JVM policies | 28 | 0 | 0 |
| Moderation | 29 | 0 | 0 |
| Total | 1563 | 1 | 0 |

Tests use fictional identities, isolated local MongoDB databases and temporary media. The existing optional PDF fixture is skipped. After the full Campus suite, its 11 re-entry tests also passed after widening returning-student recognition to verified delegated student roles without restoring old privileges. Windows symlink tests were rerun outside the restricted sandbox and all passed. The moderation suite also passed outside the sandbox after its in-process HTTP client stalled in the restricted run. No test failure was waived.

## Multi-student and request-count checks

- 128 distinct retained owners queued independently; at most four synthetic source jobs ran at once. Duplicate jobs coalesced, over-capacity admission was rejected, and sessions did not cross owners.
- 64 fictional student records started with different missing data. Attendance and grades were filled into their own existing records, changed test marks replaced earlier marks, and unrelated history was preserved.
- A bounded read-only report fixture made three POSTs on a cold read. A new owner-verified session restored completion receipts and made one POST for the latest report. This is a deterministic request-count comparison, not a real portal latency or college-wide load benchmark.
- New tests cover empty-history rotation, slow first-page retrieval, short receipt expiry, database outage fallback, source refusal/timeout messages, raster-image isolation, encrypted photo retention, re-entry approval permissions and interrupted deletion recovery.

## Source samples and live limitation

The private previously saved official pages parse into **384 attendance period records**, **7 assessment rows** for the selected term, **6 internal rows** for the selected term, **11 final-result rows** for the selected result selection, **71 credit rows** and **21 populated profile values**. Marks and internal forms each expose seven supported term choices; the result form exposes 18 month/mode choices. These counts describe one authorized account and selected saved reports, not all terms for all students. The saved HTML and personal values are excluded from the repository and delivery.

This turn's browser attendance inspection confirmed 384 explicit period marks and an absent percentage-summary table. The source session expired on further navigation. The local project's fresh sign-in then received **HTTP 403, “Open in a browser”**, on the official AMS login page before credentials were sent. Fresh end-to-end university data retrieval remains **unverified on this connection**. It requires permitted backend access and a fresh user-completed CAPTCHA. The release does not bypass this refusal, synthesize official records or guarantee compatibility with future layouts. Source-only document/form coverage limitations from `AMS-COVERAGE-v1.2.6.md` still apply.

## Build and artifact checks

Web and Gradle builds passed. APK package is `in.velstudents.veltechams`, version **1.2.7**, code **20331**, minimum Android API 24 and target API 36. Its v2 APK signature verifies with the same test certificate as the preceding preview. The supplied original logo SHA-256 remains `6574f2c3970ef3487dfdc154edb14c243cac9a6a2fea590794df70150e6f8154`.

All **184** bundled APK web files match `frontend/dist` byte for byte. APK SHA-256: `dbf1069b816dd77471396744e1af37e4413076e49d58427f58c47bcd6c2ba8be`. This is a test-signed preview, not a production-signed release. A physical Android device, notification-provider delivery, production cloud routing and live college capacity were not tested. No production deployment, key rotation or database migration was performed.

Machine-readable evidence is in `evidence-v1.2.7/verification.json`. ZIP CRC, all manifest hashes, source inventory, private-data exclusions and nested APK assets are checked after export; the resulting archive receipt is kept alongside the local delivery artifacts.
