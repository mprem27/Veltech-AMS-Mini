# Verification — v2.1.4

Checked locally on 13 November 2026. These are local regression, browser and build checks using fictional fixtures, not production or physical-phone acceptance.

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Frontend | 503 | 0 | 0 |
| Campus API | 469 | 0 | 0 |
| Academic | 262 | 0 | 1 |
| Android helpers | 27 | 0 | 0 |

1,261 unique test cases passed, plus ten academic subtests. The optional academic reference fixture was not mounted; nine dependency/deprecation warnings remain. Full frontend and Campus suites include the final story and album regressions. Windows symlink fixtures in Android helper tests passed with appropriate local test permissions.

## Browser evidence

Used the real local Campus API, disposable fictional accounts and an academic fixture at 360×780 and 390×844 phone viewports. Verified story editor tools, actual text story publication, legacy text-only story viewing, grouped author rail, pause/next/close, full-screen layout, owner Story options and the real viewers request. The final story frame measured x=0, y=0, width=360, height=780, document width=360. Progress remained paused. The browser error log for the final story build was empty.

Selected two photo files through the browser chooser, reordered their cover, published the album and advanced to photo 2 of 2. Like changed to pressed and its computed colour was rgb(255, 48, 64). Community messages showed Under development. A local CC0 MDN flower fixture played in the full-screen reel viewer: its video was playing and the adjacent video was paused; two players were mounted at the first reel. The existing 100-slot renderer regression remains bounded to three players.

Final screenshots under evidence/v2.1.4 show the phone story editor, published story, story owner options, album and reel controls. No real university account, outgoing mail or production social publication was used. No real user was deleted.

## Builds and packaging

Vite/PWA and Gradle preview compilation passed. APK Signature Scheme v2 verified. Package in.velstudents.veltechams; versionName 2.1.4; versionCode 20314; minSdk 24; targetSdk 36. The preview is test-signed; an existing production installation requires its original signing key. The APK bundles the reviewed frontend and connects to the configured HTTPS backend. The preview release check passes web/Android version checks and reports the expected missing private production configuration; deployment readiness is not claimed.

Delivery validation checks source/web ZIP CRC, root/version, included APK equality, every APK-bundled web file against frontend/dist, retained dependency lock entries, excluded private state and original logo SHA-256. The logo remains 6574f2c3970ef3487dfdc154edb14c243cac9a6a2fea590794df70150e6f8154. Production environment, Docker/deployment files, release configuration and signing keys are unchanged. The delivery manifest records commit, file sizes and hashes. The earlier same-name ZIP is backed up before replacement.

## Operation and limits

Deploy the matching Campus backend to apply the story DTO/privacy fixes. Retain existing database volumes and encryption keys. Nothing was deployed or published. No new runtime dependencies or Android architecture migration were introduced. Existing source-session/CAPTCHA controls remain.

Real AMS completeness against each student's private source pages, production FerretDB performance, physical-phone FPS/memory and closed-app Firebase delivery need operator/device acceptance. Read README-HOW-TO-RUN.md, RELEASE-v2.1.4.md and CODE-REVIEW-v2.1.4.md. The prior release verification remains in VERIFICATION-v2.1.3-historical.md.
