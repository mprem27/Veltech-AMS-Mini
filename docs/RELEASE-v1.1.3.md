# Veltech Mini AMS v1.1.3

This release preserves the React/Vite frontend, Campus Node API, FastAPI academic service, native Android shell, original logo and Android package `in.velstudents.veltechams`. Existing user records are retained. No production service has been deployed or APK published.

## College outages and login

New student sign-in still prepares the official university verification. Incorrect credentials or an incorrect university CAPTCHA never become an outage login.

When the college connection fails, an active student who previously completed university verification can enter the last verified password and a fresh application verification code to open the application workspace. The password verifier must be less than seven days old. Codes are browser/identity-bound, expire after two minutes and are consumed atomically even on an incorrect answer. Password changes, disabled accounts, expired codes and replay are rejected. Challenge storage contains hashes, not the password or readable answer.

Outage access lasts at most 12 hours and cannot be extended by rolling session renewal. It grants application access to the already verified student; it creates no AMS session and does not change any university verification timestamp. Logout and administrator revocation remain effective. Operators can disable this feature with `CAMPUS_OUTAGE_LOGIN_ENABLED=false` on all Campus replicas.

Saved attendance, marks and other successfully retrieved records remain available while the college is down. Available published results can be checked through the configured university results portal. Fresh attendance, timetable and internal marks require the college AMS service to recover. A new or unverified student must wait for college verification. College password revocation cannot be detected while the college is offline; the recent-verifier requirement and fixed session lifetime bound this limitation.

The academic login operation now has a 35-second cancellation deadline; standalone challenge loading has a 15-second deadline. The Campus login transport allows 45 seconds and the frontend allows 55 seconds. Previously, Campus waited up to 165 seconds. A short 15-second circuit prevents repeated login waits immediately after a connection failure. Credential rejections and explicit busy/cooldown responses do not open that circuit. Source refresh transport is also bounded to 45 seconds. No password request is retried automatically by the transport.

## Multiple cloud servers

Campus replicas can share recovery codes, sessions, academic owner links and production rate-limit counters through the existing shared database. Optional `ACADEMIC_API_URLS` accepts up to eight explicit comma-separated academic service URLs. New browser challenges use deterministic owner routing. A trusted node identifier is stored with the academic link and used for authenticated workspace reads, refresh and logout. Adding nodes does not silently move an existing live AMS connection. A removed node requires reconnection.

This does not replicate in-memory university HTTP clients. Each academic node still needs a single worker or sticky routing to that worker, matching service/JWT/encryption keys and the shared academic database. Use private TLS/VPN connectivity between clouds. Persistent media and notification/mail workers also need shared storage and suitable queue ownership. See the upgrade guide before changing a running topology.

## Interface and Android

The reported blank Community search screen was traced to conflicting Android navigation rules: the bottom bar retained `top: 0` as well as `bottom: 0`, covering the page with its background. The obsolete sticky inset was removed and the phone bottom bar now has an explicit top reset and bounded height. A regression resolves matching rules across the actual stylesheets at widths 320, 360, 412, 650 and 700 pixels; the v1.1.2 baseline reproduces the conflicting insets. Search, feed and profile content can occupy the area above the bar. Student and admin routes also have a recoverable error boundary with Retry, Campus home and explicit Reload actions, rather than an unhandled blank screen.

- Student result refresh and sync screens use plain connection language. Technical primary/secondary labels and upstream report errors are removed from these screens. Verification dates and retained-record labels remain visible.
- Cloudflare/HTML error responses become connection messages. Tracebacks, SQL, secret assignments and implementation paths are filtered. Responses carry a diagnostic request ID; server error logs contain bounded metadata rather than credentials or request bodies.
- Admin overview gains searchable, permission-filtered workspace actions, direct section navigation and a quieter layout. These controls do not grant additional permissions.
- Automatic academic refresh now has a separate on/off switch and explicit interval buttons. Existing binary device preferences retain switches; multi-option preferences retain choice buttons.
- Feed previews release their video when autoplay is disabled, Data Saver is enabled, Android pauses the Activity or Android signals memory pressure. Returning to the Activity rechecks visibility. Offscreen posts use browser-supported deferred layout/paint. The full reel viewer retains its bounded player allocation.
- The native shell forwards memory pressure without destroying the current document or clearing user data. No new native dependency or architecture migration was introduced.

## Delivery and limits

The archive contains full source, the built web app and `android/out/veltech-ams-mini-v1.1.3-preview.apk`, version 1.1.3 / code 20323. The APK is test-signed. Updating an installed production copy requires its original private signing key and a version code higher than the APK currently distributed. The original production configuration and signing keys were not changed.

Automated checks and archive validation are recorded in `docs/evidence/v1.1.3/verification.json`. Live student AMS completeness, production Cloudflare origin diagnosis, physical-phone performance, closed-app notifications and final visual acceptance still require operator/device testing. Browser visual review could not start because the Computer Use service timed out. No fabricated screenshots or guarantee of zero defects is provided.
