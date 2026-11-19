# v1.2.5 verification - 19 November 2026

## Final automated checks

| Suite | Passed | Skipped | Failed |
|---|---:|---:|---:|
| Frontend | 593 | 0 | 0 |
| Campus | 562 | 0 | 0 |
| Academic | 311 | 1 | 0 |
| Android | 28 | 0 | 0 |
| Moderation | 29 | 0 | 0 |
| Total | 1523 | 1 | 0 |

The skip is the existing optional PDF fixture. Tests use fictional records, temporary media and an isolated disposable MongoDB. Final logs and machine-readable receipts are in evidence-v1.2.5. The web build and actual native Android source compile; signature verification passes. Existing production configuration/signing/deployment files were not changed.

## Executed regression coverage

- Missing-configuration and transiently failed saved checks recover and publish once after readiness. Flagged/restricted jobs do not become public through recovery. Cold starts keep new content queued with zero spent attempts. Clean publication failures remain private instead of being mislabeled as flagged content. A quarantine applied during inference prevents automatic public creation.
- Private readiness distinguishes missing configuration, wrong key, loading and dependency reasons without exposing keys. The model loader runs outside the health event loop and retries failed initialization. The local unconfigured doctor emits a safe configuration_missing result; it is not evidence that the real AWS checker is configured.
- Unicode compatibility/invisible characters are normalized before scoring; model label inventories are validated against the installed pinned configurations. Short English text with Latin accents is not treated as an unsupported script. Controlled fake-model reports verify routing/coverage behavior; no newly trained model or measured real-world classifier accuracy is claimed. The original full inference evaluator is preserved and the new score audit handles missing labels as unknown.
- Story source selection, text publication/drafts/account cancellation, tap versus drag/pinch/cancel, text-layer editing and owner-story routing have interaction tests. Author-only viewers/archive and privacy retain their earlier coverage. Phone layout compiles, but no screenshot/device visual acceptance was performed.
- Explicit TD/classless hour grids and plain/delimited course identities are supported. Contradictory source totals, mismatched CSS status and unknown course identity are rejected. The larger independent per-kind history budgets and earlier pagination/source ownership regressions remain passing.
- New university challenges fail over to a different configured node and report its actual stable owner ID. Pinned CAPTCHA/login/refresh operations are never replayed. Admission/authentication errors do not fan out. Waiting is bounded; upstream university sessions cannot be transferred by a global HTTP load balancer.
- Multi-cloud generator tests validate shared-state confirmation, safe distinct HTTPS origins, weights/health allocation, verified TLS, affinity and no write replay. These are code/config tests, not an actual AWS/Azure failure drill or HAProxy process validation.

## Artifact preservation

APK: `in.velstudents.veltechams`, versionName `1.2.5`, versionCode `20329`, min SDK24 / target36, 14,233,104 bytes. SHA-256 `e4688a2ca10e4bc909ff1247ffb4a98d4ef967f69a7f65714bf6e00c5874823e`. All **183** built web files match the APK byte-for-byte. Local test signer SHA-256 `58c2ec1e6d895ae974f57dea3a8a64783953717f1f13abcc9c61067e37136945` matches earlier previews. A production update requires the original private signing key.

Original logo SHA-256 `6574f2c3970ef3487dfdc154edb14c243cac9a6a2fea590794df70150e6f8154` matches the supplied file byte-for-byte. No database migration, package/architecture/logo change or new dependency was introduced. The source ZIP excludes real credentials/database contents/media, model weights, dependency caches and private keys. Opt-in multi-cloud planning files are new; existing production Compose/Docker/signing files are preserved.

## Deployment and acceptance still required

The unavailable-checker screenshot requires the matching private worker/configuration on your AWS server. Use MODERATION-RECOVERY-v1.2.5.md to rebuild the two backend services, preserve keys/model/media volumes and verify readiness. An APK alone cannot install server models or supply RAM. Generic classifiers and sampled frames have false positives/negatives; representative labelled calibration is still needed, particularly for Tamil/Hindi/code-mixed content.

No real authenticated student portal comparison was performed. Compare app/source records for representative students and every report/selector/page, attendance, internal/test/lab/assignment/final marks, zero/unpublished values and primary/secondary outage/reconnect cases. Supported parser fixtures do not guarantee every unknown university layout or records unavailable at the source. Real CAPTCHA/session requirements remain.

Physical Android camera, system gallery, keyboard, Recents/process death, gesture/layout, notification/push/battery behavior and original-key update acceptance remain staging/device checks. No new visual screenshots or Linux container/OCR end-to-end run was performed.

The user confirmed AWS/Cloudflare are live and Azure is not created. No Azure resources, shared cloud storage, global balancer, billing or DNS were configured. The opt-in guide explains the required shared Campus/Academic database namespaces, media, secrets and stable Academic routing. Traffic routing alone cannot make a single failed database/media host available. HAProxy hosting and optional managed balancer costs are separate; no paid service was activated.

No Git push, production deployment, public APK publication or production signing occurred. Use UPGRADE-v1.2.5.md and deploy/multicloud/README.md for the concrete rollout/staging steps. Previous verification remains historical.

## Final free-software constraint

The user subsequently required a free-software path. The generator now outputs only self-hosted HAProxy configuration; paid Cloudflare Load Balancing payload generation was removed. A regression checks that no paid Cloudflare API/output remains. The complete frontend suite was rerun: 593 passed. Other service/native code and the matching web/APK were unchanged by this final script/documentation adjustment. Total final regression passes are 1,523, with one existing optional skip.

The selected software/models have no new paid API or subscription requirement. Actual AWS/Azure compute, storage and bandwidth are outside that guarantee; no unlimited free hosting or video CDN claim is made. See FREE-SELF-HOSTING-v1.2.5.md.

The source base commit is 0d0e5e5a4d2437dac0a860a1fc11fbf5ef17b925; final free-only script/documentation/test changes remain in the isolated working tree. The delivery manifest hashes the actual final source. Automatic approval review hit an account usage limit and blocked temporary test-database cleanup; it was not executed. No protected-operation workaround was used.
