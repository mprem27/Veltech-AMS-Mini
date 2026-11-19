# v1.2.4 verification - 18 November 2026

## Final automated checks

| Suite | Passed | Skipped | Failed |
|---|---:|---:|---:|
| Frontend | 585 | 0 | 0 |
| Campus | 552 | 0 | 0 |
| Academic | 307 | 1 | 0 |
| Android | 28 | 0 | 0 |
| Moderation | 22 | 0 | 0 |
| Total | 1494 | 1 | 0 |

The skip is the existing optional PDF fixture. Tests use fictional records and an isolated temporary MongoDB. No live student credentials or production data were used. Raw final logs and machine-readable summaries are in evidence-v1.2.4. Both the built web and actual Android source compile; the preview APK signature verifies.

## Measured comparison

For 4,000 fictional result rows with retained complementary marks, the previous per-row linear checkpoint lookup took a median **5075.66 ms**, versus **83.08 ms** with the indexed merge, across three runs each. Outputs match except verification timestamps. This is local merge CPU work on a shared host with an in-memory DB adapter; it is not university transfer latency or a phone FPS/startup measurement. Full samples and a reproducible benchmark accepting the prior storage.py are included in evidence-v1.2.4.

A separate integration regression persists 5,000 class records and 4,500 result rows over incremental checkpoints, retains zero marks and leaves another account untouched. Per-kind retention remains bounded at 4,000 summaries / 12,000 class records / 8,000 result rows. Primary table scans retain their own bounded limits; truncation is explicitly incomplete, including inline dashboard tables. Pagination/source/time limits still apply.

## Reviewed behavior

- Known read-only form and grouped TD header variants, labelled span attendance, fraction marks, separate report budgets and indexed persistence/deduplication are covered.
- Stories publish directly without model/admin pre-review. Post/reel clean checks publish; flagged checks enter private review; incomplete/service-failed checks remain private for retry. Admin-only policy changes are audited and client fields cannot bypass checks. Quarantined media, ownership, posting restrictions and author privacy remain enforced. The existing optional automatic-rejection policy still applies if an admin enables it.
- Event/profile/legacy asset checks stay intact; publication checks include complete albums and text layers. Failed direct queue items back off without starving another owner.
- Media pan/zoom, bounded transforms, archived story appearance, drag/pinch calculations and pointer interaction have regression coverage. Author Seen by/archive permissions retain existing coverage. Original media is not re-encoded with overlays.
- Selected Settings controls use explicit contrast/wrapping. Native setup waits for launch completion and requests only selected permissions after a user action. Camera/mic are requested separately, so microphone denial cannot misreport an allowed camera. Tracks stop immediately; late results are ignored after close; the device marker avoids a repeated Recents prompt.
- Suggestions exclude self, following and pending users; refresh/follow and rollback are preserved. A personalized pagination regression reads 31 records exactly once without losing cursor boundaries.

## Artifact checks

APK: package `in.velstudents.veltechams`, versionName `1.2.4`, code `20328`, min SDK24 / target36, 14,231,792 bytes. SHA-256: `2a6084b03697502868e5aece74efa59bf59d7b76fe5305f232222f9fddc416d3`. All **183** built web files match the APK byte-for-byte. Signature certificate SHA-256 `58c2ec1e6d895ae974f57dea3a8a64783953717f1f13abcc9c61067e37136945` is the same local debug test signer as earlier previews; this is not a production-key release.

The project logo matches the supplied original byte-for-byte: SHA-256 `6574f2c3970ef3487dfdc154edb14c243cac9a6a2fea590794df70150e6f8154`. Production configuration, Docker/Compose files, package ID, original signing configuration and database topology remain unchanged. The source delivery excludes environments, real database/media state, private keys, model weights, dependency caches and generated native build trees.

## Verification still required

No real authenticated student portal comparison was available. On staging, compare official and app counts for representative students, every semester/selector/pager, attendance, internal/lab/test/assignment/final marks, published results, zero/unpublished values and outage/reconnection. The supported parsers cannot guarantee unknown university layouts or records not returned by the source. CAPTCHA/session expiration and upstream availability remain real constraints.

No new screenshot-based visual verification was possible. Browser testing stopped because computer-use could not establish the active browser URL for its policy check; no alternate UI automation was used to bypass that stop. Component interaction tests and compiled CSS passed, but phone/desktop visual acceptance is still needed.

Physical Android camera/permission/Recents/process-death/keyboard/scroll/sound/push behavior, OEM battery rules and the original-key production update need device checks. Allowing notification permission alone does not configure server push. No every-phone performance guarantee is made.

The existing moderation runtime passes controlled tests. No new model training/calibration or Linux Docker/OCR end-to-end run was performed. Deployed private workers, pinned dependencies/weights and persistent media configuration are still required. Generic classifiers and sampled video frames have false positives/negatives; no perfect classification claim is made.

No Git push, production deployment, public APK publication, database migration or production signing was performed. See UPGRADE-v1.2.4.md for merge/run and staging acceptance. Earlier verification is preserved as historical evidence.
