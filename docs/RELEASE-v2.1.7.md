# Veltech Mini AMS v2.1.7

This update builds on v2.1.5 commit `37fd267` on branch `codex/v2.1.7-mobile-security`. VersionName is 2.1.7 and the preview Android versionCode is 20317. The original logo and package `in.velstudents.veltechams` are retained. No production configuration, signing keys, infrastructure, deployment files or database volumes were replaced. Runtime dependency lock entries are unchanged.

## Community and stories

The mixed feed adds horizontal suggested-person cards, an author row and working like/comment/save/share actions for feed reels. Likes and saves use the existing optimistic controller, account fences and server reconciliation. Report and content options now open in a focused dialog that becomes a bottom sheet on phones, with touch-sized reason choices. The original brand remains; chat remains under development.

Your story uses your avatar with an add badge. The private story archive moves to your social profile. Story tools use text, appearance and audience icons. Camera opens inside the editor, supports photos and up to 45 seconds of video, and requests microphone access only when enabled. Camera streams are released on close, a late permission result, camera switching or backgrounding. Failed recordings do not publish partial clips. Normal capture no longer needs an external camera activity.

An unfinished story can recover from encrypted, owner-scoped device storage for six hours. Text, filenames and media bytes are encrypted; the non-exportable device key stays on the device. Successful publication removes the saved draft. Logout/account changes clear recovery storage. This is convenience recovery, not protection from malicious code running in the app origin. If browser storage is blocked, keep the editor open until sharing.

## Android and web launch

Android now saves/restores WebView navigation on activity recreation. The native bridge distinguishes a restored activity or reloaded document from a new process launch, so returning from recent apps or restoring a document skips the logo animation. A fresh native launch still shows the original animation. A browser tab shows the animation once per tab session; refreshing that tab skips it. Reduced-motion and disabled-animation preferences remain supported.

An OS can still terminate the app or an external picker before returning a selected file. A selection that never reached the app cannot be recovered. Real-device camera/process-death testing remains required.

## Academics and settings

On phones, credit and final-result reports show course cards with field labels instead of a clipped desktop table. Course identity, earned credits, source grades, zero values, warnings and semester/year labels are retained. Desktop tables and exports remain available. The published credit total stays first. Data-source tools use a compact disclosure. Binary settings use switches; multiple-value settings use radio buttons/chips rather than dropdowns.

The existing AMS and secondary-results adapters, university challenge rules, encrypted credentials, section retention and stale-record indicators are preserved. One-second progress checks do not mean one complete university scrape per second. Source refresh keeps its existing request minimum and backoff; it cannot override university session expiry or a required CAPTCHA. Private student records were not supplied for live comparisons in this release.

## Student identity

New verified students receive `shortname_vtunumber` by default. Startup and verified sign-in safely repair the old generated `ams_<hex>` handles while preserving custom usernames. Collisions receive a unique suffix. The verified VTU email is displayed consistently in account/admin views and used on new event tickets. Searching the admin directory by the complete VTU email also works.

The internal academic email, owner ID, sealed credential and AcademicLink binding are unchanged. These opaque identifiers are not display email addresses and must not be manually rewritten in the database.

## Events and feedback

Authorized event managers can add up to twelve short-text, long-text, choice or confirmation questions. Required answers, lengths, choices and types are checked by both the form and API. Answers retain their original question labels. Once booking starts, question meaning is fixed, including after cancellation. A schema-version check prevents a concurrent edit from issuing a ticket validated against old questions. Existing scopes, seat limits, rule acceptance, QR checks, payment verification and refund restrictions stay in force.

Managers can inspect saved answers in event operations. QR-only/manual-only delegates do not receive custom answers; contacts are restricted to managers or staff with event email access. Students see only their own registration answers.

Support administrators can configure common feedback topics. Students can select a topic and write feedback; frequently used published topics appear first. The API checks the support update grant, validates topics, audits changes and rejects unpublished choices.

## Security and delivery

The browser API now supplies Content Security Policy, same-origin device Permissions Policy and HTTPS-only HSTS in secure production requests. Existing CSRF, session, role/action, media ownership and native origin boundaries are retained. See `SECURITY-v2.1.7.md` for operating requirements. No application can be guaranteed immune to attacks.

The ZIP includes the complete source project and compiled test-signed preview APK. The web bundle is delivered separately. The preview cannot replace an installed app signed with a different key. Production updates require the original signing key, an approved production version/configuration change and the matching backend deployment. Nothing was published or deployed.

Read `README-HOW-TO-RUN.md`, `VERIFICATION.md` and `CODE-REVIEW-v2.1.7.md`. Browser visual review was blocked by the desktop tool's URL verification; physical-phone visuals, frame rate, live AMS completeness, closed-app notifications and payment checkout require a controlled pilot before student distribution.
