# v1.3.4 verification

Recorded 17 November 2026 (Asia/Calcutta), on the isolated release branch.

| Current suite | Tests | Passed | Skipped |
| --- | ---: | ---: | ---: |
| Full frontend | 550 | 550 | 0 |
| Android policy/bridge/tooling | 27 | 27 | 0 |

**577 current checks passed, with zero failures.** Runtime npm advisory checks for frontend, Campus and Android reported zero vulnerabilities. Raw dependency graphs remain locked; no library or architecture migration was introduced.

Current tests exercise Community navigation across related routes; CSS navigation in normal flow at five phone widths; author/options/media/actions/caption structure; direct reel comments versus media opening; an embedded reel region that leaves the document/root usable while allocating at most three video players; login acknowledgement/CAPTCHA retry; native installation-link suppression; update prompts for known older installations; equal, newer and unknown installed versions; update dismissal and foreground retries. Existing academic display, cache, session, role, social reaction, media and accessibility regressions remain in the frontend suite.

Campus/academic/native implementations, production deployment/signing configuration and original logo bytes were compared against the v1.1.3 baseline and are unchanged. Backend and academic suites were not rerun for this frontend-only update. Their prior verification remains in `VERIFICATION-v1.1.3.md`; those historical counts are not presented as current executions.

The production web build and Android preview build are required before export. Artifact validation records APK package/version, signature, original logo and byte-for-byte equality of bundled web assets in `evidence/v1.3.4/artifacts.json`. Archive export then checks CRC and every delivery-manifest hash. Preview package is `in.velstudents.veltechams`, version 1.3.4 / code 20324. Updating a production installation requires its original signing key and an appropriate increasing code.

Browser visual review could not start because Computer Use timed out. The CSS/React tests are not screenshots or a device FPS measurement. Live college login/completeness, actual camera/Recents behaviour, closed-app notification delivery and physical-phone visual/performance acceptance remain operator checks. No production release or website was published.
