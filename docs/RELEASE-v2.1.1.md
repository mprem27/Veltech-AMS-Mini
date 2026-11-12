# Veltech Mini AMS 2.1.1

This update retains the existing application structure, original logo, staged logo reveal, bundled Manrope font and Android package `in.velstudents.veltechams`. Android versionName is 2.1.1 and versionCode is 20310. Existing posts, reels, document import, messaging and role controls are retained.

## AMS refresh and incomplete records

The local source-session lease now renews after a successful authenticated read. Defaults are two hours of inactivity and a maximum of twenty-four hours from connection. A running app no longer loses the retained connection simply because an earlier short local timer elapsed. These values do not extend the university's cookies: an official expiry, CAPTCHA, service restart or changed source page may still require reconnecting. The single login and on-page reconnect dialog reuse the encrypted saved password when available; the password is never returned to the browser. A wrong CAPTCHA does not force a password change.

Timetable, report modules and auxiliary records load concurrently. Profile/photo enrichment no longer holds up initial academic reports. Each report form gets its own bounded allowance, so grade-history requests do not consume the allowance for tests or internal marks. Completed historic selections are revisited after five minutes; unfinished selections are retried on later refreshes. Current pages are read fresh. Complementary assessment columns merge, contradictory source values are rejected and saved records survive source failures. Unknown or unpublished marks are never invented.

The UI polls progress every second during a running job. Source requests retain a two-minute minimum; background source checks require a live signed-in, opted-in phone registration. A content revision prevents identical source responses and telemetry-only changes from repeatedly replacing the full workspace. The inspected AMS source has no established change-event API, so detecting changes still requires periodic reads. This release does not claim one-second university polling or uninterrupted access.

## Secondary official results source

Default: <https://results.veltech.edu.in/Stulogin/Parent/Login.htm>.

The public page inspected on 12 November 2026 has a username-only POST to `Validation.aspx`. The connector submits only the current student's already verified university identifier. It never submits an AMS password to the secondary site. It accepts supported labelled results only after confirming the same student identity. It retains prior records if the layout or login requirements change.

AMS stays primary. The secondary source is queued when a verified student's AMS refresh is unavailable or expired, and students can select **Check secondary results**. It fills published-result gaps; it cannot substitute for AMS attendance, timetable, profile or internal reports. Where AMS already has a grade for the same course and semester, that grade takes priority.

Open **Settings → Results & GPA → Secondary university results**. A full administrator, an administrator assigned `academics.rules:update`, or an **AMS operator** can edit the login URL and enable/disable fallback. The same control appears under University records. Changes are audited. The URL must remain an HTTPS login page on `results.veltech.edu.in`, without credentials or query parameters. A different future host requires reviewing and updating the connector allowlist; directing student identifiers to arbitrary websites is intentionally unsupported.

Only the public login form and controlled result-page fixtures were tested. No real student account or private secondary result page was accessed. A changed private layout will report unavailable and retain saved records.

## Semesters, grading and official links

All term controls wrap on narrow screens. Terms sort by academic year, with Winter before Summer, and numeric semesters retain cumulative numbering. Source codes alone do not establish a student's semester number. An authorized administrator can add a regulation with its official reference, exact programme/batch/department scope, grade points, optional non-overlapping mark ranges, non-credit grade codes, attendance threshold and first academic season. An explicit matching rule plus a full batch maps source seasons to numeric semesters. Without that evidence, readable source-year/season labels remain visible. Existing university regulation references are retained; new regulations must be supplied manually.

The results view and Settings show the regulation library and calculation rules. Official source grade points and published GPA remain authoritative; estimates need complete eligible credits and points. The student portal directory includes AMS, results, Clique, Examly, C2C and university references.

Authorized staff can remove archived exam/calendar items from normal history and restore them from removed history. The audit record remains. Active publications must first be withdrawn/archived; assigned scope still applies.

## Phone alerts when closed

The APK now includes an optional Firebase Cloud Messaging service and a session-bound server outbox. Signals contain opaque identifiers rather than marks or message bodies. Before showing an alert, Android checks the current account, signed-in session and authorized unread inbox. Sign-out revokes registrations. Quiet hours, permission and Android channel sound controls still apply. The notification page includes search, category counts and wrapping filters.

To activate immediate delivery:

1. Register Android package `in.velstudents.veltechams` in your own Firebase project and enable Cloud Messaging.
2. Copy `config/firebase.example.env` entries into the existing `.private/campus.env`. Enter the project's public API key, mobile app ID, project ID and sender ID. Add a private service account JSON with permission to send FCM. For Compose dotenv use one single-quoted line, for example `FIREBASE_SERVICE_ACCOUNT_JSON='{"type":"service_account",...}'`, replacing the entire example with real JSON. Keep it private. An alternative `GOOGLE_APPLICATION_CREDENTIALS` file must exist inside the running container and be mounted read-only by the operator.
3. Run `docker compose up -d --force-recreate campus` (include your existing Compose database/production options). Both supplied deployment compositions already load `.private/campus.env`; no client build embeds the private service key.
4. Install the updated APK, sign in, enable system alerts, grant Android notification permission and select **Check phone delivery** in Settings → Notifications. Check delivery after closing the app on a real phone.

Without these keys, the app reports that immediate phone delivery needs setup; its existing fifteen-minute periodic inbox job remains available. Google Play services, network, valid app/source sessions and phone battery policy affect delivery. Force-stop pauses app work until reopening. No Firebase project, real provider send or physical-phone delivery was exercised in this local release.

## Install and upgrade

Use [README-HOW-TO-RUN.md](../README-HOW-TO-RUN.md). Back up databases/media and preserve `.private/` keys before replacing application source. Never run `docker compose down -v` to upgrade. Do not initialize an empty database over an existing deployment.

The included APK is a signature-verified **test-signed preview**, targeting `https://app.veltech-mini-ams.me`. Connected features require this backend deployed at that origin. Production updates need the original release keystore, which is not included. See [VERIFICATION.md](VERIFICATION.md) for the actual checks and outstanding acceptance.
