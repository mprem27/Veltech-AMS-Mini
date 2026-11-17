# Veltech Mini AMS v1.1.2

This update retains the existing React/Vite, Node Campus API, FastAPI academic service and Android WebView application. The supplied logo and package `in.velstudents.veltechams` are unchanged.

## Administration

- New overview hierarchy: refresh status, moderation/exam priorities, operational counts, publishing actions, upcoming dates and recent activity.
- Search the sidebar by module name. Search only filters links already assigned to the administrator; it does not grant permissions.
- Phone layouts use compact overview cards and a card layout for the people directory. View-only accounts do not see account-editing shortcuts.
- Independent overview counts run concurrently instead of serially. Overview reads no longer rewrite the administrator-account record. Responses include a server update time; failed refreshes retain visibly stale records.

## Student sign-in and live records

Every new university-student sign-in first prepares a fresh, browser-bound AMS challenge. The student enters the official CAPTCHA when AMS supplies it. The public client cannot turn off this preparation with a request flag. Staff and assigned operators continue using their local application credentials; those passwords are not sent to AMS.

An incorrect or expired answer discards the consumed challenge and loads a new one while retaining the password only in the current login form for retry. Signing in, leaving the form or clearing it removes that form state. It is not written to browser storage.

After login, valid authenticated AMS sessions continue refreshing without a CAPTCHA for each request. If the university expires its session, remembered-password reconnection is attempted only within the existing verified binding. A new official challenge still needs the student. Neither the app nor this update bypasses university verification.

AMS remains primary for attendance, timetable, internal marks and academic records. Supported published results can refresh from the configured secondary portal after primary work finishes, including when only part of the first primary sync succeeded. A completed secondary result now invalidates the displayed workspace even when the primary content version is unchanged. Source reconnection errors no longer permanently stop the authorized secondary/status loop. Revoked application sessions stop automatic dispatch.

Actual upstream requests retain the two-minute minimum to avoid overlapping work and portal rate limits. Job progress is checked every second while primary or secondary work is active. Idle status checks run every 30 seconds while visible and online. Manual-only, offline and hidden states retain their controls. A source without the requested records stays visibly incomplete; no missing mark is invented.

## Android

- Pause WebView timers while the Activity is paused and resume them on return. The existing native notification jobs remain separate.
- Handle renderer loss by removing and destroying the failed WebView and presenting an explicit Reopen workspace action. Do not automatically loop on a crashing page or clear account storage.
- Keep renderer recovery distinct from a fresh cold launch so it does not replay the opening animation as a new launch.
- Retain the existing origin-restricted bridge, bundled web screens, SSL rejection, back handling, permission controls and signing boundaries. No Compose rewrite or new native dependencies.

The included APK is a **test-signed preview**, version 1.1.2 / code 20322. It is not a published production APK. Existing installed releases require their original private signing key and a code greater than the currently distributed APK. Build with a private copy of the new configuration; the tracked production configuration was deliberately retained.

## Imports and phone layouts

Academic and community grid tracks can shrink inside the phone viewport rather than expanding the entire page. Academic tables remain available on desktop, with record cards on phones. Blank PDF pages skip unnecessary OCR startup. A slow OCR process returns a specific timeout message; unreviewed or empty imports do not silently publish a schedule.

## Security

Legacy university student accounts cannot use the local campus password endpoints to avoid source verification. Browser ownership, one-use academic challenges, account binding, staff separation, CSRF, secure-cookie and origin checks remain in force. Authenticated API requests explicitly marked cross-site are rejected. Both public student login routes use the login traffic controls; the portal limiter recognizes the unified identity field so different students on a shared IP are not all treated as one empty identity.

Runtime npm advisory checks reported no vulnerabilities at delivery. This is a dependency check, not a penetration test or a guarantee against compromise. Preserve production encryption/service keys, HTTPS routing, private database access and backups. Deploy matching Campus and academic services before distributing new frontend/APK features.

See [upgrade steps](UPGRADE-v1.1.2.md), [verification](VERIFICATION.md) and [code review](CODE-REVIEW-v1.1.2.md). Live university login, complete account-specific records, production provider delivery and physical-phone performance still need operator acceptance. Visual desktop review was interrupted by the Computer Use URL-verification guard and is not marked passed.
