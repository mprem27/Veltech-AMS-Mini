# v1.2.2 verification - 18 November 2026

## Automated checks

| Suite | Passed | Skipped | Failed |
|---|---:|---:|---:|
| Frontend | 563 | 0 | 0 |
| Campus integration / security | 531 | 0 | 0 |
| Academic | 278 | 1 | 0 |
| Android JVM / generator / release checks | 27 | 0 | 0 |
| Local moderation Python / private HTTP API / media checks | 22 | 0 | 0 |
| Total | 1421 | 1 | 0 |

The academic skip is an existing optional source-PDF fixture, not an authentication or marks regression. Tests use isolated/synthetic fixtures and a disposable local MongoDB; no production data was changed.

New checks cover model revision/threshold validation, missing score/coverage handling, automatic publication for clean author/admin content, all carousel assets, private media/profile boundaries, fail-closed retries/busy responses, competing workers and stale results, restart recovery, owner withdrawal, comments/edits/stories, account-scoped status polling, appeals, restricted cases and user reports, modal confirmation/cancellation/double taps, tone resources, bounded decoder time/output and real PCM decoding. Existing mandatory CAPTCHA, ownership, permission and academic consistency tests remain passing.

Web production build and Android assembleDebug succeeded. The two opt-in Compose combinations pass `config --quiet` with isolated placeholder environment files. Web and Campus production dependency audits (`npm audit --omit=dev`) report zero advisories at the check time; Python `pip check` reports no broken requirements. This does not establish that every native/model/system package is vulnerability-free.

## Real local model and media smoke observations

All four exact pinned model revisions loaded offline on CPU in 21.42 seconds during a smoke run. A synthetic safe English campus invitation scored toxicity 0.000515; a synthetic abusive threat scored toxicity 0.988196 and threat 0.837537. A generated benign campus poster scored NSFW 0.001121 and graphic-violence triage 0.002002. Text inferences took approximately 0.15 / 0.05 seconds and the poster approximately 1.05 seconds on this machine.

A generated 3.2-second colour/silent-audio MP4 passed real ffprobe/FFmpeg extraction: three samples, audio WAV extracted, no scene cap. The final extraction took 4.05 seconds under concurrent build/test load. Local CPU int8 Whisper decoded the extracted silence with PyAV18.1.0, produced zero speech segments and completed in 2.94 seconds. These are small smoke observations, NOT accuracy/throughput/mobile-performance benchmarks. Synthetic colour-marker fixtures, mocked OCR and controlled audio/text findings verify processing paths, not real harmful-media detection accuracy.

## APK and preserved identity

- Package: `in.velstudents.veltechams`; version1.2.2; versionCode20326; minSDK24/targetSDK36.
- Test-signed preview: Android Debug certificate SHA-256 `58c2ec1e6d895ae974f57dea3a8a64783953717f1f13abcc9c61067e37136945`; APK v2 signature verified.
- 184 bundled web files are byte-identical to the final production web build.
- APK SHA-256: `f5a44aa3ccf692571712d81294780f8cdc2925232833c9686c0891578fb68765`.
- Original supplied logo is byte-identical: SHA-256 `6574f2c3970ef3487dfdc154edb14c243cac9a6a2fea590794df70150e6f8154`.
- Production signing config and existing Campus Docker/Compose deployment files are unchanged. New opt-in files are separate. No production signing keys were used.

## Checks requiring staging / a physical phone

The Linux Docker engine was unavailable, so no container image build/start or full Linux OCR-to-publication test is claimed. Real host Tesseract and its language packs were unavailable; OCR was covered with controlled fixtures and explicit failure paths. The supplied Dockerfile includes FFmpeg and all three OCR packs, and readiness checks require them.

Visual browser automation stopped because the helper could not confidently identify the current URL. React interaction/render tests and the scoped stacking regression pass; no new visual screenshot verification is claimed. Physical-phone notification sounds/delivery, OEM battery restrictions, camera/Recents behaviour and real AMS CAPTCHA/records were not exercised with student credentials. Verify these on staging and representative phones before broad release.

Generic classifiers and sampled frames cannot guarantee detection, multilingual accuracy, legal classification or zero false positives/negatives. Use the supplied private calibration/evaluation tool and institutional review process. An APK signed with a different production key needs the original signing workflow; do not uninstall student data to force a preview install.

Detailed raw test/build logs, dependency audits, model smoke observations, signature/metadata and asset checks are under `evidence/v1.2.2/`. Nothing was pushed, deployed or published.

## Account deletion hotfix

The Campus and academic suites were rerun after the verified AMS ownership/source-node fix: 531 Campus passes and 278 academic passes with one existing fixture skip. The frontend, Android and moderation runtime code/preview APK are unchanged; their prior 563, 27 and 22 passes remain applicable. The additional tests cover safe ownership proof, foreign/unverified records, disabled retries, saved node routing, cleanup acknowledgement, moderation-owner cleanup and simultaneous migration/deactivation. Detailed current backend logs are in evidence/v1.2.2/account-deletion-fix/. No production database was accessed and no production user was deleted. See ACCOUNT-DELETION-FIX-v1.2.2.md for deployment order.
