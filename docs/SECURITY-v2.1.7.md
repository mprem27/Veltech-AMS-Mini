# Security and operation — v2.1.7

Security reduces risk; an application cannot be promised to be unhackable. This release adds browser CSP, first-party camera/microphone/location permissions policy, HTTPS HSTS, input validation for event questions and feedback topics, question-version concurrency checks, and restricted event answer/contact disclosure. Tests cover forged and unauthorized actions. Runtime npm audits reported zero known advisories on 16 November 2026; this is a point-in-time dependency check, not a penetration test.

## Before publishing

1. Back up the existing databases, private configuration, encryption keys and original Android signing key. Verify restoration in a separate environment. Preserve existing owner/email bindings and encrypted records; do not create a second production database accidentally.
2. Serve the public app only over HTTPS. Set exact allowed origins, secure cookies and only the actual reverse-proxy address/subnet as trusted. Restrict database ports and academic/internal bridge endpoints to the private network. Keep OS, reverse proxy, Android System WebView and dependencies patched.
3. Keep the academic service key, JWT secret, database credentials, provider credentials, encryption keys and signing material outside the shared ZIP and Git. Do not rotate encryption keys without a tested re-encryption plan: existing credentials/cache bindings depend on them.
4. Give staff the smallest required role and action grants. Keep administrator accounts separate from student accounts. Review account access/audit events and revoke access promptly. Restrict administrative access at the gateway where operationally appropriate; this release does not add or claim an MFA implementation.
5. Run `node scripts/release-check.mjs --preview --json` for local configuration checks. For an approved production build, set the proper increasing release version/code privately and use the original signing key. Configuration presence does not verify TLS, provider delivery, reachability or source credentials.
6. Configure Firebase for immediate closed-app Android push, VAPID for browser push and a verified mail sender as needed. A background polling fallback is periodic and can be delayed by the OS. Test permission denial, logout, expired sessions, quiet hours, battery saving and force-stop behavior. Request only permissions needed for the action the user selects.
7. Compare attendance, complete internal/test/lab records, credit ledgers and every available semester against AMS using consenting test students. Compare secondary published results separately. Do not suppress required university verification or claim data is current after a failed source read.
8. Test paid and free event booking, cancellation/refund boundaries, simultaneous last-seat bookings, QR replay, staff revocation, required questions and provider callbacks in a test environment. Test the payment provider's browser/native compatibility; no live transaction was performed for this release.
9. Review uploaded documents/media and moderation reports. Imports remain editable drafts; OCR does not guarantee perfect extraction from arbitrary files. Monitor API errors, response times, storage and rate limits. Keep a responsible security-reporting contact available to students.

## Retained boundaries

Verified display aliases do not alter the internal academic binding. Public campus announcements still use the existing authorized publication policy; private member content keeps its audience rules. New custom answers are visible to their participant and event managers, not ordinary scanner delegates. The native bridge remains first-party only. Same-origin script compromise could use device keys, so device encryption does not replace XSS defenses or authentication.

Binary preference switches do not override Android/browser permission decisions. Camera and microphone prompts occur when using capture. Notification registration remains account-scoped; disablement and logout stop account-specific delivery. No location permission is requested merely to open the app.

## Sources used during review

- [Android WebView state and lifecycle](https://developer.android.com/develop/ui/views/layout/webapps/managing-webview)
- [Android renderer termination handling](https://developer.android.com/develop/ui/views/layout/webapps/handle-termination)
- [Android activity lifecycle](https://developer.android.com/guide/components/activities/activity-lifecycle)
- [OWASP Node.js security guidance](https://cheatsheetseries.owasp.org/cheatsheets/Nodejs_Security_Cheat_Sheet.html)
