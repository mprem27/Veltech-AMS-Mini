# v1.1.3 verification

Recorded on the isolated release branch. Source, web build and Android preview are delivered together.

| Suite | Tests | Passed | Skipped |
| --- | ---: | ---: | ---: |
| Frontend | 542 | 542 | 0 |
| Campus API | 495 | 495 | 0 |
| Academic | 263 | 262 | 1 |
| Android policy and bridge | 27 | 27 | 0 |

**1,326 tests passed; one optional external reference-PDF fixture was skipped.** Final suites have zero failures. Runtime npm audits for frontend, Campus and Android reported zero advisories. Exact aggregates are in `evidence/v1.1.3/verification.json`. Test MongoDB databases are isolated from deployment data.

Outage checks exercise previously verified access, fresh browser-bound codes, atomic consumption across two Campus servers, wrong answers, password changes, inactive accounts, expiry, replay, bounded non-renewing sessions and logout. Credential rejection never becomes outage recovery. Routing tests keep owner challenges deterministic and retained source requests pinned after pool expansion. Deadline tests cancel slow academic work. Existing parser, marks, sync, role, media, event and permission regressions remain included.

The supplied Community blank-screen issue is reproduced in the v1.1.2 CSS: a fixed bottom navigation retained `top: 0`, stretching across the screen. The updated cross-stylesheet regression verifies bounded navigation at 320, 360, 412, 650 and 700 pixels. React tests exercise a failed route and successful retry without restarting the app. Feed tests verify release of a visible preview when Data Saver or autoplay changes; the full viewer remains bounded to three resident players.

Controlled local benchmark: six login attempts against a synthetic unavailable service produced six upstream calls before and one after. Measured wall times were 765.84 ms and 117.48 ms with a 100 ms synthetic response and a fixed cooldown clock. This is a transport regression experiment, not live AMS latency or phone FPS. See `evidence/v1.1.3/performance.json` and `scripts/benchmark-login-outage.mjs` for the scenario.

The web build and APK compilation/signature checks must succeed before archive export. Export validates every bundled web asset against the APK, then ZIP CRC and manifest hashes are checked. Final artifact metadata is recorded in `evidence/v1.1.3/artifacts.json`. The original logo bytes and production configuration are unchanged. Preview version is 1.1.3 / 20323 with the original package ID; this test signature cannot replace a differently signed production install.

No live college credentials were used. Production origin/Cloudflare configuration, complete account-specific university data, camera/Recents behavior on actual phones, device frame rates and closed-app notification provider delivery still require operator acceptance. Browser visual review could not start because Computer Use timed out; automated CSS/React checks are not presented as screenshots. No production deployment or publication was performed.

The previous delivery report is retained as `VERIFICATION-v1.1.2.md`.
