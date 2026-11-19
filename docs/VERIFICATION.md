# v1.2.6 verification - 19 November 2026

| Suite | Passed | Skipped | Failed |
|---|---:|---:|---:|
| Frontend | 597 | 0 | 0 |
| Campus | 563 | 0 | 0 |
| Academic | 320 | 1 | 0 |
| Android | 28 | 0 | 0 |
| Moderation | 29 | 0 | 0 |
| Total | 1537 | 1 | 0 |

The skip is the existing optional PDF fixture. Full suites use fictional records, temporary media and an isolated local MongoDB. An initial frontend run exposed an unnecessary empty model-lab option; it was fixed and the full suite passed again. An initial Campus run exposed a test relying on automatic default results-source enablement; the fixture now explicitly opts in, and the complete final Campus run passes all 563 tests. No remaining test failures were ignored. The final Academic run passes after checking month changes against the observed dropdown postback and adding stale-summary/profile-content regressions.

The actual web build and native Android build succeed. APK signature verification passes; aapt confirms package in.velstudents.veltechams, version1.2.6/code20330. All 183 bundled web files match the built frontend byte for byte. The original supplied logo hash is unchanged. The signer is a debug/test certificate, not a production signing key. See evidence-v1.2.6/verification.json for the machine-readable receipt and APK hash.

A read-only inspection of one explicitly authorized live AMS account also reproduced the attendance and result-selector failures. See AMS-COVERAGE-v1.2.6.md for precise per-selection counts and source-only limitations. Regression fixtures contain fictional data. The private saved HTML remains outside the repository and delivery. A scan of the 1287 releasable source files present at the audit step found no matching inspected personal-field values; pre-existing real-looking sample roll numbers in comments/docstrings were replaced with a fictional sample. Release ZIP CRC, manifest, nested APK assets and excluded-file checks are performed after packaging.

Packaging now prunes dependency/private/model/build directories before traversing them. Its source list matched the Git source inventory with zero omissions/extras; an isolated fixture verified private uploads, credentials, model weights and key files were not candidates. This avoids walking Windows dependency junctions during export.

## Retained security and moderation boundaries

Owner-qualified snapshots, immutable academic links, CSRF, role restrictions, pinned CAPTCHA/session completion, secure credential handling, source URL restrictions, read-only report allowlists and bounded pagination remain tested. Posts/reels retain complete automatic screening, private failed checks and flagged review. Story direct publication, author-only Seen by, quarantine and posting restrictions retain their existing tests. No trained model was replaced and no real-world classifier accuracy claim is made.

## Acceptance still required before student-wide publication

- Validate representative university accounts/programs and every offered semester against AMS. The current inspection covers one account and selected reports; future layouts and unpublished values cannot be guaranteed.
- Course-material cascading selectors are not automatically traversed. The fee landing contains payment entry rather than statement history, and the inspected account links no examination-schedule report. Missing source data is not invented.
- Upstream university session expiry and CAPTCHA requirements remain authoritative. Valid connections refresh at the existing bounded minimum, not with a full portal scrape each second.
- The real AWS content worker/readiness, closed-app push/provider delivery, cloud routing/failover, storage durability, load capacity and physical-phone behavior were not verified by these local tests. Azure is not created. Existing production configuration and signing/deployment files are unchanged, and no publication/deployment occurred.

Read UPGRADE-v1.2.6.md before merging and retain existing data, secrets, volumes, original signing keys and node IDs. Updating the APK alone does not update the deployed Academic backend or enable the moderation worker.
