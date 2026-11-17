# Security and publication guide

The update strengthens defenses but cannot make the app impossible to hack. Security also depends on the server, credentials, backups, permissions and maintenance.

## Controls in this source

The Campus API retains authenticated, role-scoped access, CSRF checks, bounded input, login/request rate limits, validated owned media, generic server errors and private academic links. New event/feedback fields are allowlisted and validated. Student mailbox presentation never merges identities by email. Android device actions require the configured HTTPS origin and main app document; camera recovery additionally checks its route and owner. Story drafts are encrypted locally and cleared on logout. Encryption does not protect against malicious code already running in the same trusted page.

The response middleware adds a restrictive script/object/frame CSP, feature permissions limited to the app origin and same-origin resource isolation. Production secure-cookie responses receive HSTS. These complement existing secure/HttpOnly/SameSite cookies and no-store API responses. This follows the defense-in-depth approach in the [OWASP Node.js guidance](https://cheatsheetseries.owasp.org/cheatsheets/Nodejs_security_cheat_sheet.html).

## Before publishing

1. Retain your existing database and persistent encryption/signing keys. Back up `.private/`, database volumes and uploaded media separately. Test restoring a backup. Do not replace existing keys with fresh setup values during an upgrade.
2. Use your HTTPS domain and exact allowed origins. Keep `CAMPUS_COOKIE_SECURE=true`. If a reverse proxy is used, `CAMPUS_TRUST_PROXY` must name only its trusted address/subnet, never a wildcard. Keep database and Academic service ports private.
3. Keep secrets in private environment files or the hosting secret store. Restrict administrator accounts and assign only the actions each role needs. Do not share admin sessions or university passwords.
4. Deploy the reviewed backend/web build first. Run `node scripts/release-check.mjs --preview` for configuration checks; this sanitized archive deliberately fails private-configuration checks until your real settings are restored. Do not treat the check as a penetration test.
5. Build the production APK using the original package ID and original private signing key. The included test-signed APK must not be advertised as a compatible production update. Keep the release config private and use a version code greater than the one already published.
6. Configure Firebase server/client settings for immediate Android delivery, and VAPID settings for browser push if used. Verify delivery using fictional test notifications on real devices after dismissing the app. Confirm logout stops account delivery. Android force-stop and battery restrictions affect delivery; periodic jobs cannot substitute for instant push.
7. Apply runtime/OS/dependency patches and review access/audit logs. The runtime npm audit recorded with this delivery reported zero known advisories; that result is time-specific and not proof of absence of vulnerabilities.

## Permission and device pilot

Ask for camera, microphone, location and notifications only when the student uses the matching feature. Test denied permissions as well as allowed permissions. No background location access was added. Test camera/photo/video capture, switching cameras, background/recent-app return, process recreation, keyboard/back handling, slow network, logout/account changes and notification sound selection on supported phones.

Android can destroy an activity while it is backgrounded. This release stores a small validated route rather than a large WebView history and recovers private story drafts/captures; see the [Android activity lifecycle](https://developer.android.com/topic/libraries/architecture/views/activity-lifecycle-views) and [WebView management guidance](https://developer.android.com/develop/ui/views/layout/webapps/managing-webview). A real device test is still needed to confirm each manufacturer's behavior.
