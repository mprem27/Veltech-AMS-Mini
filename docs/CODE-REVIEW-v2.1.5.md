# Code review — v2.1.5

Reviewed against v2.1.4 (`f457067`): community navigation and collections, media lifecycle, story gestures, username uniqueness, Home settings, academic invalidation, update notices, login and native routing.

| Finding | Change | Evidence |
| --- | --- | --- |
| Wide reels occupied only the middle of a tall blue frame. | Full-height black player, default cover, explicit contain/cover switch; retain original media. | Phone frame measured 360×780 at x=0/y=0; video fit cover; caption bottom 756 |
| Reel options and close overlapped after the layout change. | Separate positions using the actual content-menu class. | Final phone screenshot shows both controls independently |
| Missing thumbnails produced large empty preview cards. | Actual muted video preview only for sufficiently visible cards, with data saver/autoplay controls and cleanup. | Twenty-card regression mounts zero offscreen videos, one visible video and releases it on leaving |
| Profile reels had no open handler. | Connect profile grid/cards to the bounded reel viewer. | Route/build review and browser profile collections |
| Feed filters cluttered the community landing page. | Own-profile collections use the existing privacy-aware paginated feed API. | Saved reel appeared in the owner's Saved collection after an actual API save |
| Username checks could show an outdated result; duplicate saves used a generic error. | Debounce and abort checks; clear unavailable state on edit; retain atomic unique index with a friendly conflict response. | Case-insensitive API regression and phone duplicate-save rejection |
| Native background returns deliberately restarted the splash. | Remove resume replay; route notification taps inside the existing document. | Fresh/route/resume/reduced-motion launch regressions and native build |
| Phone login did not require acknowledging the app's student-developed status. | Required checkbox plus submit guard; clearer phone layout. | No-request-before-ack regression; phone sign-in disabled until checked |
| Accepted update installation left the wrapper dialog open. | Accepted-action callback closes/defer notice; failures remain retryable. | Component test verifies dialog removal and no repeat on remount |
| Legacy sync status with no module version could fail to invalidate saved data. | Include successful primary/secondary timestamps when no explicit content version exists. | Commit-vs-progress key regression |
| A late older overview could be marked as the newest commit. | Record the overview's actual observed version and retry mismatches. | Older snapshot followed by current snapshot regression; superseded-read tests retained |
| Stale accounts waited a full extra interval on opening. | Schedule promptly from last success, bound clock skew, listen to native resume. | Stale/fresh/future clock and native-resume regressions |
| Optional Home media increased eager imports. | Lazy stories/customizer, persisted section order/visibility. | Home regressions and final web build |
| Adding credit summaries could double-count the same credits. | Published total first; unique-course explicit-earned fallback; reject ambiguity. | Published, repeated, missing and conflicting credit tests |

## Measured scope

1,272 unique tests passed: 513 frontend, 470 Campus API, 262 academic and 27 Android helpers. Ten academic subtests also passed. One optional reference fixture was skipped; nine dependency/deprecation warnings remain. The academic suite required localhost access during collection; its completed permission-enabled run passed.

The initial static JavaScript import graph is approximately 480,059 bytes (156,377 gzip), compared with 477,265 (155,149 gzip) in v2.1.4: about 1.2 KB additional compressed initial JavaScript. This counts HTML module-preloads and recursively imported static JS, excluding dynamic imports, CSS, fonts and media; it is not a network/FPS benchmark. Optional Home story/editor code is in separate chunks. No runtime/native dependencies were added.

The existing 100-reel renderer test remains bounded to three player elements. The final first-reel browser check mounted two players, one playing and one paused. This preserves the existing bound; no improvement in physical decoder count or frame rate is claimed. Screenshots cover 360×780 and 390×844 phone views and desktop checking at 1280×900.

## Acceptance boundaries

Only disposable fictional accounts and local media were used. No real account, source credential or production data was modified. Privacy/role/media ownership, unique usernames, AMS source verification and rate limits remain in effect. Original logo hash, package ID and dependency lock entries are retained; production/signing/deployment files are unchanged. Source export excludes secrets, databases, machine caches and signing keys.

Private AMS completeness for each student, production FerretDB query plans, Firebase phone delivery, physical Android startup/FPS/memory and production load remain unverified. The preview is test-signed; original production-key signing and backend deployment are operator steps. The app implements its own campus social experience; licensed music, exported rendered edits and completed chat are not added in this release.
