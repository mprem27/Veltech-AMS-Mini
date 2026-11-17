# Code review — v2.1.7

Reviewed the changes against v2.1.5 (`37fd267`) on `codex/v2.1.7-mobile-security`, with regression tests and a native compilation. This is not an independent security audit or physical-phone acceptance.

## Bugs fixed and checked

- MainActivity always loaded the initial URL on recreation. It now restores WebView navigation and reports restored/reloaded document state through the existing native hello. AppLaunch uses this state; same-tab web reloads keep the animation dismissed. Pending bridge checks do not expose an interactive page behind the opening decision.
- Story capture previously depended on an external camera intent. The inline camera now bounds capture size/duration, releases tracks on all close/background/late-permission paths, avoids accidental outer-form submission, and rejects partial clips after a recorder error.
- Story draft recovery is encrypted and account-scoped, expires after six hours, clears on logout/account changes and successful publication, and fences delayed writes. Cached ciphertext is discarded when the device key is cleared. Storage cleanup failure after a successful publication does not turn that success into a retry/duplicate-post error.
- Generated student handles and opaque internal email addresses appeared in admin views. Safe alias repair and verified email presentation now preserve custom handles and all academic owner/credential bindings. Uppercase legacy principals and username collisions are covered.
- Event questions needed authoritative server validation. Unknown/reserved keys, unsupported types, lengths, choices and missing confirmations are rejected before reservation. MongoDB subdocuments are converted to plain field definitions before validation. A schema-version compare and persistent ticket-history guard prevent concurrent question edits and changes after cancellation.
- QR-only staff received participant contacts and custom answers. The operations DTO now returns answers only to managers, and contacts only to managers/email delegates. Tests verify access revocation and scanner limits.
- Topic customization enforces support update permission, schema bounds and published choices. Existing feedback owner isolation, CSRF, submission idempotency and response delivery tests remain passing.
- Phone report cards retain explicit zero marks/credits, semester order and source warnings. Desktop tables and export logic remain. Binary settings are switches; radio choices support arrow-key wrapping and disabled states.
- Content menus use a modal focus/back-button lifecycle. Reports open as phone bottom sheets. Feed reels reuse the existing optimistic controller and account fences; comment actions open the viewer conversation. The compact feed card explicitly overrides the full-screen player's dark background to retain contrast.

## Architecture and performance decisions

The existing React/Vite screens and native Java WebView shell remain. No runtime library was added. Explainable feed suggestions already use relationships, interests, recency and engagement; there is no labeled dataset or evaluation supporting a new ML model.

| Option | Decision |
| --- | --- |
| WorkManager | Retain the existing account-scoped JobScheduler fallback and Firebase push; no complex new native job queue justifies a second scheduler. |
| Room | Retain existing encrypted academic cache and add bounded encrypted story recovery; no duplicate native database. |
| Media3 | Keep web video with visible-only previews and at most three viewer players. Measure on devices before introducing a separate player/bridge. |
| Coroutines | No Kotlin migration is needed for this Java shell and browser media API. |
| Baseline Profiles | Require real release-device traces and a native baseline-profile harness; do not ship fabricated profiles or performance claims. |
| Feed virtualization | Preserve cursor pagination and stable existing feed reconciliation. Player lifecycle is measured; no new virtualization dependency without scroll/layout measurements. |

Three actual AppLaunch mounts in the same web-tab storage changed from three splash presentations to one. The 100-reel React scenario retains at most three viewer players; off-screen previews have none. These are interaction/residency checks, not Android FPS, decoder RAM or startup timing measurements. The evidence folder contains the exact scenarios and build-size comparison.

## Preserved and unverified

Original logo hash, Android package ID, runtime dependency entries, production config/signing/deployment files and internal academic bindings were checked. No live database was wiped or merged. The only persistent data migration changes old generated handles for already verified students; use normal backup practice before deployment.

Automated checks cannot guarantee every phone, arbitrary PDF extraction, commercial-app parity or immunity to attacks. The Windows browser tool stopped because it could not verify the URL, so no new phone-width screenshot or visual acceptance is claimed. Real AMS completeness, native camera/process restoration, accessibility on devices, closed-app push/provider delivery and payment checkout remain pilot checks. No production deployment, release signing or publication was performed.
