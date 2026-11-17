# v1.1.2 verification

Recorded 17 November 2026 (Asia/Kolkata) on the isolated release branch.

| Suite | Tests | Passed | Skipped |
| --- | ---: | ---: | ---: |
| Frontend | 537 | 537 | 0 |
| Campus | 485 | 485 | 0 |
| Android | 27 | 27 | 0 |
| Academic | 261 | 260 | 1 |

All final Node suites report zero failures. The academic suite passes; its optional external reference-PDF fixture is absent and skipped. Earlier failed runs exposed verified-session test-fixture changes, a blank-PDF OCR timeout and a test-database connection loss; these were corrected and the affected/full suites rerun. Test databases are separate from deployment data.

The production web build succeeds. Android compiles for minSdk 24 / targetSdk 36 and APK signature verification succeeds with v2 signing. The preview package is `in.velstudents.veltechams`, version 1.1.2 / code 20322. All 183 bundled web files match `frontend/dist` byte for byte. The original logo is unchanged; production signing configuration and Compose topology have no source changes. The production-config file has checkout line-ending differences only.

Runtime npm audits for frontend, Campus and Android report zero known vulnerabilities. Private configuration is intentionally excluded; the configuration checker confirms matching web/preview versions but correctly requires operator database, service and encryption values before deployment.

## Controlled performance measurement

The actual old/new overview handlers were measured using the same simulated 15 ms database operations, four samples per handler. Median handler time changed from 261.53 ms to 29.85 ms; peak simultaneous permitted count queries changed from 1 to 8. This is a controlled route benchmark, not measured production latency or Android frame rate. Raw samples are in [performance evidence](evidence/v1.1.2/performance.json).

## Acceptance not completed

Desktop visual review stopped when Computer Use could not verify the browser URL. No visual pass or generated replacement screenshot is claimed. Own-account AMS completeness, live secondary pages, physical-device smoothness/startup/renderer recovery, notifications with real providers and a same-key production APK update still need operator acceptance. No deployment, remote push or APK publication was performed.

See [machine-readable checks](evidence/v1.1.2/verification.json), [code review](CODE-REVIEW-v1.1.2.md) and [upgrade steps](UPGRADE-v1.1.2.md). Historical v1.1.1 evidence remains in its existing evidence directory.
