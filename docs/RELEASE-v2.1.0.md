# Veltech Mini AMS 2.1.0

This update preserves the project folders, original logo and package ID. Android versionCode 20309 remains higher than the previous build even though the requested display version is now 2.1.0.

## Login and sync

A returning valid app session opens the workspace without another password form. Manual and automatic source refresh reuse its authorized AMS session. A new source sign-in prepares the official university login; CAPTCHA appears only if the university requests it. Challenges are short-lived and bound to the browser that started them. Authentication must confirm the same student principal before a link or remembered credential is saved.

The optional remembered AMS password is encrypted with the existing persistent campus link key, bound to the campus user and university principal, excluded from normal model reads, and never returned to the screen. Reconnect retrieves it internally and prompts for CAPTCHA only where possible. Users can remove it or enter a different password. There is no credential in JavaScript localStorage, a download archive or an Android job's preferences. Background notification jobs use the existing app session rather than an AMS password.

A recognized old workspace password can open cached records during an upstream service outage; rejected credentials or CAPTCHA cannot use that outage fallback. New source verification is still required to refresh expired records. Automatic source requests use a two-minute minimum and backoff. Progress and already completed sections update every second while a refresh is active. Saved data remains available when a module fails.

## Home of Veltech reference verification

The [Google Play listing](https://play.google.com/store/apps/details?id=com.siva.homeofveltech) advertises direct live AMS data and smoother sessions. Its linked [developer privacy policy](https://sites.google.com/view/home-of-veltech-privacy/home), dated 25 March 2025, states that credentials and academic data are stored on-device, credentials use Android EncryptedSharedPreferences, and the portal is accessed over HTTPS. These are developer declarations, not a source-code or runtime audit. Neither source supplies an integration API or establishes CAPTCHA-free authentication. The [official AMS login](https://ams.veltech.edu.in/Login.aspx) currently includes a CAPTCHA.

The suitable parts of that design are incorporated here: owner-bound session reuse, encrypted optional remembering, offline data, incremental refresh and explicit reconnection. The project's shared campus backend remains the source integration for both web and Android. It therefore uses server-side credential encryption with an explicit UI explanation, rather than claiming a device-only model. No private app endpoint was guessed, copied or reverse engineered.

## Interface and management

Home shows Attendance by subject and Today's classes without expanding sections; Sync now appears above the profile photo. The duplicate overall gauge and summary metrics are removed. Empty attendance offers in-place reconnect. Readable year/session filters replace raw prefixed codes; unreported marks are never treated as zero.

Admin/staff messaging supports plain text, sanitized HTML preview, labelled web/mail links and private attachments with ownership and size limits. SMTP and Brevo receive bounded in-memory bytes, with no arbitrary URL/file reads. Role checks and per-recipient idempotent queues remain in effect. Password recovery is limited to staff access roles; institutional student mailboxes direct to official AMS.

Schedule uploads can preview into an unsaved draft. Only explicitly printed academic metadata fills blank fields; staff edits are preserved. Searchable PDFs, spreadsheets and Word tables remain supported. A bounded local OCR fallback is installed in the Docker academic image for scans. OCR never publishes without staff review. A saved draft is retained if its file attachment subsequently fails.

Examination history distinguishes completed, withdrawn and removed schedules. Staff can archive a completed publication. Calendar history retains archived holidays/special days while excluding them from effective student policies. Role and department boundaries still apply. Admin posts, images and reels remain available through existing publishing controls.

The original approved PNG is unchanged, including the full calendar emblem. The cap, swooshes and centre reveal are followed by the specified title and footer, on black, without added light effects. The Manrope font is bundled locally for web and APK. The standalone Android Activity bundles the shared React screens; it requires the configured backend for connected services.

## Deployment and acceptance

Preserve private configuration, original signing key, persistent volumes and encryption keys. Do not reset data to update. Run Setup/Start from the run guide or rebuild the production Docker services; the academic image now installs Tesseract. Configure the mail provider, HTTPS origin and push keys where used. Deploy the updated API before distributing the APK that uses the new routes.

The included APK is test-signed. It cannot upgrade a differently signed installed release; a production update must be rebuilt with the original release key. Source archives exclude credentials, private configuration, database contents, node_modules and signing keys.

See VERIFICATION.md for the checks actually performed and remaining live AMS, mail-delivery and physical-phone acceptance checks. No local test establishes a zero-bug production guarantee or uninterrupted university availability.
