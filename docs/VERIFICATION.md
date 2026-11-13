# Verification — v2.1.3

Checked locally on 13 November 2026. These are local regression/build checks with fictional fixtures, not production or physical-phone acceptance.

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Frontend | 494 | 0 | 0 |
| Campus API | 467 | 0 | 0 |
| Academic | 262 | 0 | 1 |
| Android helpers | 27 | 0 | 0 |

1,250 unique test cases passed, plus ten academic subtests. Campus consists of a complete 466-case run and the subsequent focused delayed-bootstrap regression; its seven academic-link and three permanent-removal cases passed together after the final backend guard. The optional academic reference fixture was not mounted; nine dependency/deprecation warnings remain. Android helper symlink fixtures were initially blocked by sandbox privileges, then all 27 passed with appropriate Windows test permissions.

## Browser evidence

Real local Campus API with disposable fictional accounts and academic fixtures, at 390px phone and 1280px desktop viewports. Verified the redesigned feed, community header/navigation, project/photo filtering, two publishing steps, file chooser, landscape default, quarter-turn rotation, fitting, caption and actual publication. The saved post retained rotate(90deg) and contain. The bounded phone preview measured 264 by 138 pixels, document width 375 at a 390 viewport, with hidden frame overflow. Administrator directory/details displayed the permanent deletion form with its submit disabled until confirmations were supplied. Browser error log inspection returned no errors. Screenshot evidence is under evidence/v2.1.3.

No real user was removed and no real university request or outgoing message was sent. Small subsequent story-transform and loading-state fixes were checked by the frontend suite and final build.

## Build and artifacts

Vite/PWA and Gradle preview compilation passed. APK Signature Scheme v2 verified. Package in.velstudents.veltechams; versionName 2.1.3; versionCode 20313; minSdk 24; targetSdk 36. Version label follows the user's request; increasing Android code keeps install ordering valid. The APK is test-signed and connects to the configured HTTPS backend. An existing production app needs the original signing key.

Packaging checks source/web ZIP CRC, root/version, included APK equality, original logo SHA-256, retained dependency lock entries and equality of every APK-bundled web file with the final website build. Original full logo SHA-256 remains 6574f2c3970ef3487dfdc154edb14c243cac9a6a2fea590794df70150e6f8154. No private secrets, database state or signing keys are included. Production configurations, Docker/deployment files and environment templates were not modified.

## Limits and operation

Matching backend source needs deployment before connected students use these new endpoints. Nothing was deployed or published. The preview release check verifies build versions but reports expected missing private configuration in the source archive. Retain existing database volumes and encryption keys when upgrading.

Real AMS completeness, session behavior on private source layouts, production FerretDB query plans, physical-phone performance and closed-app notification delivery require operator acceptance. University verification is not bypassed. Read README-HOW-TO-RUN.md, RELEASE-v2.1.3.md and CODE-REVIEW-v2.1.3.md.
