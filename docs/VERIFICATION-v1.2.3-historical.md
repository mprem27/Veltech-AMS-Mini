# v1.2.3 verification - 18 November 2026

## Final automated checks

| Suite | Passed | Skipped | Failed |
|---|---:|---:|---:|
| Frontend interactions/rendering/storage | 573 | 0 | 0 |
| Campus integration/security/moderation/publication | 541 | 0 | 0 |
| Academic parsing/sync/ownership/source handling | 298 | 1 | 0 |
| Android JVM/generator/release policies | 28 | 0 | 0 |
| Moderation Python/private HTTP/media cases | 22 | 0 | 0 |
| Total | 1462 | 1 | 0 |

The academic skip is the existing optional PDF-fixture test. Regression tests use fictional fixtures and an isolated disposable MongoDB. No production records, private credentials, deployment configuration or signing keys were modified. The Android preview build and signature verify successfully; its final asset receipt is in `evidence-v1.2.3/artifact-checks.json`.

## Measured synthetic comparisons

For 50 cumulative result chunks, the previous implementation wrote the full academic checkpoint 51 times. The updated implementation wrote it twice, immediately preserving the first record and finally all 50 records. With an explicitly simulated 5 ms per checkpoint and local test MongoDB, this harness took 534.35 ms before and 39.55 ms after. These are synthetic persistence timings, not measured university download times.

Eight concurrent requests for the same accepted owner-session URL produced one HTTP request with the new in-flight coalescing. The old implementation lacked coalescing and would produce eight requests (old count inferred from code). The executed new count is recorded separately. Thirty linked secondary history pages and thirty ancillary modules across bounded passes are covered by synthetic fixtures. See `evidence-v1.2.3/synthetic-performance.json`.

## Review findings repaired

- Initial selected reports were marked checked before their table was actually loaded; failed/old form state and interleaved selector/pager requests could skip history. Pagination now runs inside each selector's lifetime with fresh validation fields, and only validated complete selections are recorded as checked.
- Report budgets stopped historical discovery too early. Pending history continues within the owned background job and unread modules rotate first; ancillary partial snapshots preserve rows across passes.
- New placeholders and harmless metadata/numeric-format differences could discard confirmed or complementary marks. Zero remains a real value, retained fields are labelled and genuine attempt/semester conflicts stay separate.
- Secondary history used stale snapshots and a default node. It now uses immutable source ownership and the saved server, re-reads before merge, fences job writes, bounds queue wait as well as network I/O, parses bounded HTML progressively and discovers links on paginated tables.
- Media text layers were absent from persistence/rendering/moderation. New layers use a shared bounded validator and model fields, API projection/archive support, the published renderer and both screening stages. Maximum sticker/hashtag combinations stay within the model request limit.
- Author viewer lists were difficult to find and limited to a single page. A visible Seen by action opens a paginated owner-only sheet; stale viewer lookups are cancelled. Repeated viewer calls are deduplicated by the existing backend view set. Archive permissions are tested.
- Android renderer loss required a raw manual recovery screen. It now attempts one bounded automatic recovery, retains pending system-camera recovery data and shows a readable fallback for repeated failures. The policy executes in JVM tests and the actual Android source compiles.

## Checked artifacts and preservation

The preview is `in.velstudents.veltechams`, versionName `1.2.3`, versionCode `20327`, signed by the same local debug test certificate as the earlier preview. It is not a production-key release. Built web files are compared byte-for-byte against the APK before packaging. Original logo SHA-256 is `6574f2c3970ef3487dfdc154edb14c243cac9a6a2fea590794df70150e6f8154`, matching the user-supplied file. Production configuration, Docker/Compose files, package ID, original signing configuration and database topology remain unchanged.

## Verification still required

No real authenticated student portal session was used. Compare source and app counts for representative students, every semester/report/pager, unpublished/zero marks, reconnect/outage cases and secondary results on staging. Conservative readers cannot guarantee support for an uninspected layout or records that the university does not return. Primary university CAPTCHA/session requirements remain in force.

Browser UI preview could not be verified in this run: the in-app browser timed out on the local development server and the host browser provider was unavailable. Component interaction tests and CSS compilation pass; no new screenshot-based visual verification is claimed. Physical phone camera/low-memory/Recents/keyboard/notifications and OEM behavior need device testing. Automated tests do not guarantee identical behavior on every phone.

The moderation runtime suite passes controlled tests. No new real-model calibration or Linux Docker/OCR end-to-end run was performed for v1.2.3; see historical v1.2.2 evidence and the retained moderation setup guide. Automatic publishing requires the deployed private worker and pinned model/runtime dependencies. Generic classifiers and sampled video frames have false positives/negatives; clean automatic publication and flagged review are tested with controlled reports, not a promise of perfect classification.

No Git push, production deployment, public publication, database migration or production APK publication was performed. Merge/run/staging instructions are in `UPGRADE-v1.2.3.md`. The v1.2.2 report remains in `VERIFICATION-v1.2.2-historical.md`.
