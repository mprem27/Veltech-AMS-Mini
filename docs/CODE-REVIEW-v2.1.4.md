# Code review — v2.1.4

Reviewed the story API, author grouping, phone editor/viewer, album lifecycle, feed/reel actions, route permissions and release packaging against v2.1.3 (`f26aa77`).

| Finding | Fix | Validation |
| --- | --- | --- |
| Legacy text stories became blank because the overlay DTO overwrote text with an empty value. | Fall back to the stored story text in published/archive DTOs and the viewer. | API regressions plus actual phone-width viewing of a legacy text-only record |
| A 200-story limit ran before private-account audience checks. | Apply active-author/privacy filters before limiting, projecting only social author fields. | A readable older story remains visible behind 205 inaccessible stories; full Campus suite |
| Phone story creation used a long page with controls outside the preview. | Full-screen canvas, three tool panels, fixed Share action and Android Back handling. | 360/390px browser journeys, actual story publication and frontend suite |
| Full-screen story styling hid owner management controls. | Accessible Story options sheet retains viewers, archive and confirmed deletion. | Real API viewers request, phone screenshot, focus/back/escape review |
| HTML required validation targeted a text field hidden inside a closed tool panel. | Explicit story validation opens the text tool; link validation uses the existing safe-link policy. | Blank Share regression and final build |
| Late story fetch/upload completion could update another account or duplicate a submission. | Abort fetches, scope editor state/upload cache to the owner, fence asynchronous completion and guard Share with a ref. | Account-change upload regression, duplicate-submit regression, retry test |
| Story rail repeated each author and playback could advance before a photo loaded. | Group by author, chronological sequence, first unread entry and ready/paused/visible timing. | Grouping regressions; paused progress and visible legacy text in browser |
| Selecting more photos replaced an existing album; order was hard to review. | Append action, thumbnail cover review, reorder/remove controls and object-URL cleanup. | Composer/album regressions; actual two-photo ordered publication and carousel |
| Reel playback failure gave insufficient recovery feedback. | Explicit retry overlay with retained bounded-player lifecycle. | Existing media lifecycle/residency tests; active reel playing with adjacent reel paused in browser |
| Community messages appeared to be a finished student chat. | Explicit Under development route; preserve staff communications. | Route review and phone browser navigation |

## Measured checks

All 1,261 unique regression cases passed: 503 frontend, 469 Campus, 262 academic and 27 Android helper tests. Ten academic subtests also passed. One optional academic reference fixture was skipped; nine dependency/deprecation warnings remain. The previous release recorded 1,250 unique passing cases; this release adds eleven cases across frontend and Campus suites.

The final phone story frame measured exactly 360 by 780 pixels, at x=0/y=0, with document width 360. The paused player did not advance. The phone reel check had two mounted video elements at the first reel: one playing and its adjacent neighbour paused. The existing 100-slot renderer regression verifies at most three mounted players. These are browser/renderer observations, not physical-device FPS, battery or production-load measurements.

## Boundaries and remaining acceptance

No runtime dependencies, native stack migration, production settings, deployment files, signing keys, package ID or logo were changed. Story privacy and ownership checks, media ownership, source authentication and CAPTCHA requirements remain enforced. Tests and browser publications used disposable fictional accounts and local media. No real student data or production account was modified.

Real private AMS completeness, production FerretDB query plans, Firebase closed-app delivery and physical Android startup/frame/memory measurements were unavailable. Existing academic and native helper suites passed; this release does not claim to remove source session expiry, reproduce all social and networking services or guarantee notification delivery on every phone. Matching backend deployment and production-key signing remain operator steps.
