# v1.2.1 plan

1. Repair university CAPTCHA parsing and rendering for visible text/image challenges, with browser-bound cookies and no blind submission when a code is missing. Keep university authentication and guarded verified-account outage recovery; repeated rejected answers do not authenticate a new identity.
2. Traverse the actual semester option values while retaining their readable term labels, preserve additional assessment columns, and fix published percentage extraction without inventing grades or conversion rules.
3. Repair reel menu hit targets/layering, prefer sound after a user gesture with muted autoplay fallback, enforce a configurable video duration limit, and show slow-download feedback.
4. Add student posting switches globally/per account and a private pre-publication review queue. With no configured media-screening provider, unreviewed student submissions remain unpublished until an assigned moderator approves them. Explicit provider rejection is blocked; automated classification is never claimed when no provider ran.
5. Add regressions, run affected/full suites, build web and the test-signed Android preview, review the diff and validate a full v1.2.1 ZIP. Preserve original logo/package, private configuration, data and production signing/deployment settings.
