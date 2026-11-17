# v1.1.2 code review

The implementation was reviewed against the exact v1.1.1 delivery on an isolated Git branch.

## Findings addressed

1. A primary `contentVersion` caused `academicContentKey` to ignore completed secondary results. Include the secondary successful-commit timestamp while continuing to ignore progress-only changes.
2. A source 409 permanently blocked the entire academic controller. Separate university reconnection from revoked app authorization; retain bounded authorized status/secondary reads and recover from a new primary commit or an observed unavailable-to-active capability transition. Old in-flight status responses remain fenced by admission revision. Campus 401/403 cancels future dispatch.
3. Returning local campus-password routes could admit a legacy university student without AMS verification. Gate university students through the prepared challenge while retaining explicit staff/operator authentication. Public input cannot disable the fresh-login flag; internal authorized reconnection can reuse the university session.
4. CAPTCHA rejection erased the password and could leave a consumed challenge reusable on a failed reload. Retain the in-memory form password, clear the consumed answer/challenge, then load a fresh challenge. Keep an unused challenge on a transient busy response.
5. Administrator overview performed eight independent count reads sequentially and rewrote role metadata on a read. Run permitted reads concurrently and expose a confirmed server update time. Module search starts with permission-filtered navigation; it never expands it.
6. WebView renderer loss was unhandled. Destroy the failed renderer instance, fence document-bound work and offer explicit recovery without clearing storage. Suspend JavaScript timers while the Activity is paused.
7. Blank PDF import launched Windows OCR unnecessarily; a timeout became a generic parse error. Detect a blank rendered page first and report a specific bounded OCR timeout.
8. The release checker had a hardcoded old preview configuration. Select the preview configuration from the current package version.

## Regression scope

Behavioral tests cover fresh browser-bound preparation, no campus session before verification, legacy student password rejection, locally authenticated staff/operator roles, cross-site authenticated API reads, concurrent overview counts, CAPTCHA retry, primary/secondary snapshot changes, fast and delayed source recovery, revoked sessions and blank/slow OCR. Exam authorization fixtures now begin after student authentication; the production sign-in gate was not weakened to preserve test shortcuts.

The web build, existing Android JVM/security tests, Android compilation/signature verification, advisory checks and sanitized archive checks are recorded in [verification](VERIFICATION.md) and its current evidence file. No signing keys, production config, deployment topology or logo bytes were replaced.

## Remaining acceptance

No live student credentials were used. Account-specific AMS completeness, real university expiry behavior, device FPS/startup latency, renderer-loss recovery on physical Android, closed-app provider delivery and final visual acceptance remain manual checks. The Windows Computer Use visual check ended when its current-browser-URL policy guard could not verify the target; further UI input stopped. The available Computer Use skill instructs: "If Computer Use reports that the turn ended or that the user stopped Computer Use, stop issuing app input." No substitute generated UI images are presented as runtime screenshots.

No claim of zero possible defects or immunity to compromise is made. No production publication was performed.
