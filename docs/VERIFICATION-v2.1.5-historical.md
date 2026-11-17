# Verification — v2.1.5

Checked locally on 13 November 2026 with fictional accounts and isolated test databases. No production publication, real AMS sign-in or physical-phone acceptance was performed.

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Frontend | 513 | 0 | 0 |
| Campus API | 470 | 0 | 0 |
| Academic | 262 | 0 | 1 |
| Android helpers | 27 | 0 | 0 |

1,272 unique cases and ten academic subtests passed. One optional reference fixture was not mounted; nine dependency/deprecation warnings remain. A sandboxed academic run stalled during local database access and was stopped; the completed localhost-enabled run passed. Android helper symlink fixtures passed with appropriate Windows test permissions. Full frontend suite includes the final resume/sync/media/acknowledgement/update regressions; Home tests also passed after the lazy-loading adjustment.

## Browser checks

Used the real local Campus API, academic fixtures and disposable fictional accounts. Tested 390×844 and 360×780 phone viewports and inspected desktop at 1280×900. Login stayed disabled before acknowledging the student-developed/unofficial status, then signed in through the existing flow. Home switches/order saved on the device; stories and reels could be enabled. Name/username search found the requested fictional member. An occupied username showed the unavailable message and Save was rejected without changing the identity.

Community landing no longer shows Campus/Following/Projects/Saved filters or its notification action. Those collections appear on the owner's profile. A saved reel was visible in Saved. The profile has photo/reel grids. The final first-reel frame measured 360×780 at x=0/y=0; caption bottom was 756. The active video played while its neighbour was paused. Fill/fit, red like and save actions worked. Menu/close overlap found during review was corrected.

Created a text story through the actual API, dragged its overlay to approximately 33.3% horizontal / 30.9% vertical, and verified the published position and text. Playback displayed three story progress segments. A 900ms hold did not advance to the next story. The final Gallery label fits beside Camera and Text on small phones. The credits screen displayed the fixture's published total 144 at the top. Eight source semesters remained chronological and visible in Marks. No private source values were inferred from the fixtures. Error-log inspection returned no errors in the checked final browser journeys.

Screenshots are in evidence/v2.1.5. No real account was removed, mail sent or production media published.

## Build and artifact checks

Vite/PWA and Gradle preview builds passed. APK Signature Scheme v2 verified. Package in.velstudents.veltechams, versionName 2.1.5, versionCode 20315, minSdk 24, targetSdk 36. The preview bundles the reviewed web UI and uses the configured HTTPS backend. It is test-signed; updating a production installation requires its original signing key.

Export validation checks source/web ZIP CRC, source root/version, packaged APK equality, every APK-bundled web file against frontend/dist, original logo hash, retained dependency entries and excluded private files. Original logo SHA-256: 6574f2c3970ef3487dfdc154edb14c243cac9a6a2fea590794df70150e6f8154. Production environment, Docker/deployment files, release configuration and signing keys were retained. The same-name prior ZIP is backed up before replacement; the delivery manifest records commit, sizes and hashes.

The initial static JavaScript graph is approximately 480,059 bytes / 156,377 gzip, versus 477,265 / 155,149 in v2.1.4. That is about 1.2 KB additional compressed initial JS; dynamic imports, CSS, fonts and media are excluded. Optional Home tools/media load separately. The 100-reel renderer remains bounded to three player elements; a new twenty-preview regression mounts/reclaims only the visible preview. No physical FPS, battery, decoder-memory or load measurement is claimed.

## Operator acceptance

Deploy the matching backend, preserve private keys and database volumes, and sign production updates with the original key. Production configuration checks intentionally report missing private values in a distributable source archive; nothing was deployed or published. Source session expiry, required verification, incomplete upstream modules and rate limits remain explicit. Real AMS completeness for each student, production FerretDB behaviour and Firebase closed-app delivery require operator/device acceptance. Read README-HOW-TO-RUN.md, RELEASE-v2.1.5.md and CODE-REVIEW-v2.1.5.md.
