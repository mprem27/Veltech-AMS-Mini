# v1.3.12 recovery build

Read [changes and source-access limitation](docs/RECOVERY-BUILD-v1.3.12.md), [merge/run guide](docs/UPGRADE-RECOVERY-v1.3.12.md) and [current verification](docs/VERIFICATION-RECOVERY-v1.3.12.md). This build fixes eligible saved-account recovery during AMS refusal and aligns the web/preview APK versions. It does not bypass source restrictions or claim fresh AMS fetching while refused. The original logo, user data, production configuration and signing keys are preserved.

Earlier release documentation follows.

# v1.2.7 academic sync and returning-student update

Current version: **1.2.7 / Android preview 20331**. Read [upgrade and run steps](docs/UPGRADE-v1.2.7.md), [release notes and live-check limitation](docs/RELEASE-v1.2.7.md), [implementation plan](docs/PLAN-v1.2.7.md), and [verification](docs/VERIFICATION.md). The ZIP includes the full project, built web files and a matching test-signed preview APK. No production deployment was performed.

Older release notes follow.

# v1.2.6 academic extraction update

Current version: **1.2.6 / Android preview 20330**. Read [merge/run instructions](docs/UPGRADE-v1.2.6.md), [source coverage and limitations](docs/AMS-COVERAGE-v1.2.6.md), [release notes](docs/RELEASE-v1.2.6.md) and [verification](docs/VERIFICATION.md). Original logo, package, stored data and production configuration are preserved. The ZIP includes a matching test-signed APK. Older notes below describe previous releases.

# v1.2.5 update

Current delivery: **v1.2.5 / Android test preview 20329**. Read [the merge/run guide](docs/UPGRADE-v1.2.5.md), [AWS content-check recovery](docs/MODERATION-RECOVERY-v1.2.5.md), [release notes](docs/RELEASE-v1.2.5.md) and [verification](docs/VERIFICATION.md). The unavailable-checker screenshot requires the server worker to be configured and ready; an APK alone cannot enable it. Saved eligible checks resume automatically after recovery. Stories remain direct. [AWS/Azure planning](deploy/multicloud/README.md) is opt-in; Azure is not created and no live routing was changed. The new features use free/open-source software and no paid AI or load-balancing service; read [hosting limits](docs/FREE-SELF-HOSTING-v1.2.5.md). Preserve your private configuration, data and production signing key. Older notes below are historical.

# v1.2.2 update

For the latest merge, Android preview and optional local moderation setup, start with [UPGRADE-v1.2.2](docs/UPGRADE-v1.2.2.md) and [MODERATION-v1.2.2](docs/MODERATION-v1.2.2.md). The existing platform instructions below retain their original deployment topology.

> Current release: **v1.2.1 / Android preview 20325**. Read [the v1.2.1 upgrade guide](docs/UPGRADE-v1.2.1.md) first. The notes below include historical releases; use the current preview configuration and APK filename, not an older version's example.

# Veltech Mini AMS 1.2.1 — Run guide

## Full application on Windows

### Requirements

- Windows 10 or 11
- Docker Desktop with Linux containers and Compose v2
- Node.js 22.12 or later for frontend development and Android packaging
- PowerShell

### First setup

Open PowerShell in the extracted project directory and run:

```powershell
.\Setup.ps1
```

The setup script creates local database and application configuration under `.private/`, builds the services and starts the app. If the database is empty, it prompts you to create the first administrator. Keep `.private/` and its keys in a private backup; do not share them or place them in the ZIP.

Open **http://localhost:4100** after setup. Subsequent starts and shutdowns use:

```powershell
.\Start.ps1
.\Stop.ps1
```

Useful service checks:

```powershell
docker compose ps
docker compose logs --tail 100 campus academic
```

Do not remove database volumes when stopping the application.

## Frontend development

Run the normal setup first so the campus API is available on port 4100. Then:

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

Open **http://localhost:5173**. The Vite server proxies `/api/campus` to the local campus service. Use `npm --prefix frontend run build` to create the production web bundle.

## AMS sign-in and data refresh

Use the single sign-in screen and your own university username and password. Every fresh student sign-in verifies AMS. A university outage does not grant a new session through a cached workspace-password shortcut. The single login screen asks for the university challenge when AMS requires it. CAPTCHA and other university verification remain in control of the university portal.

The Home **Sync** button starts a refresh directly on Home. If AMS access expired, reconnect in the dialog on the same page; it does not send you to Settings.

After sign-in, the app retains an authorized AMS session for source refresh. Successful reads renew its local two-hour idle lease, up to a twenty-four-hour maximum; the university can still expire its cookies earlier. It checks sync progress every second while a refresh is running and shows each updated section as the saved records arrive. Automatic AMS requests are limited to a two-minute minimum while the app is open, connected and visible. Manual sync uses the same limit. If the portal is slow, unavailable or asks you to sign in again, previously saved records remain available.

The university may change its login page, challenge or data layout. Live sign-in and data availability require a working university session and cannot be confirmed without the student's own credentials and the university service being available.

## Student marks and results

Open **Academics → Marks** for unit tests, mid-terms, lab, assignment and internal marks. Reports retain the source semester and examination session. Semester labels map semesters 1–2 to Year 1, 3–4 to Year 2, and so on. A `?` from the source is shown as **Not published**, not as a mark. Missing data remains visibly unavailable rather than being calculated from unrelated fields.

## Admin and faculty publishing

Sign in with the administrator account created during setup. Open **Management → Publish post** or **Publish reel**. All active administrator roles can publish their own images, posts and reels. Student and faculty accounts use Community → Create. Moderating others, editing academic records and changing access remain governed by assigned administrative permissions. The composer validates image/video types and size and publishes into the student Community feed. Reels require a video. Existing campus notices remain in **News & notices**.

## Community on Android and web

Open Community for Feed, Reels and My network. Select Your story to open the story studio. On phones, Text, Filters & layout and Audience & link open bottom panels; close the panel, then Share story. A text story needs a few words. For a photo/video story, choose the file and review its fitting/rotation and audience. Failed publication retains the draft for retry. Stories stay in the rail for 24 hours; their owner can open Story options for viewers, archive or confirmed deletion.

For a multi-photo post, choose images, use Add more photos to append (up to ten), and review the thumbnail order. The first photo is the cover. Move or remove photos before Next: caption & audience and Publish post. Published albums support photo-page controls/swiping. Filters, rotation and text appearance are app display settings; originals remain intact.

Community chat intentionally shows Under development. Staff campus communications remain available through their staff routes. Deploy the matching Campus backend to apply story fixes before distributing the app to students.

## Phone notifications

Enable system or browser alerts in **Settings → Notifications** and allow the permission on the device. The Android APK supports optional immediate Firebase push after closing the app, plus periodic cached-inbox checks. Configure your own Firebase project using [the v2.2.0 setup](docs/RELEASE-v2.2.0.md#phone-alerts-when-closed); no provider credentials are shipped. Android permits periodic background jobs at a 15-minute minimum and may delay them for battery saving. A valid signed-in session and network connection are required; force-stopping the app pauses jobs until reopening. Quiet hours and silent mode apply to background notifications. Choose the Android channel sound with **Choose Android notification sound**; chime/bell/soft and volume control the sound while the web app is open. Browser/PWA background push requires configured VAPID provider keys and a subscription in Academic notifications.

## Included Android preview APK

This package includes `android/out/veltech-ams-mini-v1.2.1-preview.apk`. It is a compiled, signature-verified **test-signed preview**, built for the configured app origin `https://app.veltech-mini-ams.me`. Install it on a test device without an existing differently signed copy. It cannot update an existing differently signed APK without the original release signing key; do not uninstall a live copy just to install this preview. Connected features need the updated backend deployed at the configured origin. Signing verification does not establish physical-phone runtime acceptance.

Rebuild a preview with JDK 21 and the Android SDK:

```powershell
$env:ANDROID_HOME = "C:\path\to\Android\Sdk"
.\scripts\android-preview.ps1
```

## Exam document imports

Upload a text PDF, XLSX workbook, DOCX Word table, CSV, TSV or delimited UTF-8/UTF-16 text file. Use Course Code, Course Title, Date, Start Time and End Time columns. Common subject headers, named months and AM/PM times are supported. Every import remains a draft for staff review. An unreadable or empty extraction keeps the existing draft. Scanned PDFs use local OCR in the Docker academic service; review every recognized character. Arbitrary binary files are rejected, and unreadable imports preserve existing rows.

## Build the release Android APK

The project uses a native Android Activity with the shared React screens bundled into Android System WebView. Website/PWA deployment and APK delivery are separate.

Building a signed update requires the existing `velstudents-release.keystore` and alias, JDK 21, Android SDK platform 36 and Build-Tools 36.1.0. The source ZIP intentionally does not include the keystore or passwords. Keep the same signing key and package ID `in.velstudents.veltechams` for an in-place update.

The tracked `android/config.release.json` is intentionally unchanged. First copy the new preview config to `.private/android-v1.1.1-release.json`, retain your original signing-key location/alias, and confirm version 1.1.1 / code 20321 exceeds the published code. Supply signing passwords securely using the existing Android build instructions. After restoring the original key privately, from the project root:

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
npm --prefix frontend ci
npm --prefix frontend run build
npm --prefix android ci
npm --prefix android test
node .\scripts\android-prepare.mjs --config .\.private\android-v1.1.1-release.json --local-web frontend\dist
node .\scripts\android-build.mjs --config .\.private\android-v1.1.1-release.json
```

The verified APK is written to `android/out/veltech-ams-mini-release.apk`. Follow [the Android guide](docs/ANDROID.md) for key restoration, signature checks, phone installation and release delivery. A signed APK build is not possible without the existing signing key.

## Verification commands

```powershell
npm --prefix frontend test
npm --prefix services/campus test
npm --prefix android test
npm run build
```

Python academic-service tests are documented in [services/academic/README.md](services/academic/README.md). A local test/build does not verify access to the live AMS portal, production deployment or acceptance by a physical phone.


Year selection in Results and Marks preserves cumulative semester numbering: Year 1 → Semesters 1–2, Year 2 → Semesters 3–4, Year 3 → Semesters 5–6, Year 4 → Semesters 7–8. Roman source values are recognized. The results table rendering bug is fixed; course rows, reports and export selections retain their original semester.


## v2.1.0: reconnect, email and history

Open Home and select **Sync now**. Sync stays on Home; source verification opens in a dialog instead of routing to Settings. When the saved encrypted AMS password is available, reconnect shows the official CAPTCHA without returning the password to the browser. If no password is available, enter your current AMS password. Use **Use a different AMS password** if your university password changed. Remove remembered credentials from **Settings → University records & sync → Remove saved AMS password**. Retain the persistent academic link encryption key when upgrading; a new key cannot decrypt earlier links.

The optional remembered password is encrypted on your campus server. This matches the project's shared web/Android architecture; it is not Home of Veltech's device-only storage model. Official AMS cookies remain in a bounded source session. The existing private device cache provides offline academic viewing. Turning off remembered credentials still allows session reuse until that source session expires. University CAPTCHA is never bypassed or automatically solved.

For a student mailbox beginning with VTU at veltech.edu.in, **Forgot password** directs to the official AMS portal. Administrative and assigned staff accounts can request an application password reset using their account or verified recovery email; configure SMTP or Brevo first.

In **Management → Messages & email**, select plain text or HTML, enter labelled links as `Label | https://address`, attach up to five files, and preview before queueing. Limits are 8 MB per attachment and 12 MB total. The preview and delivery HTML are sanitized. Files are private to their uploader and queued message. Temporary uploads expire after fourteen days; retry old campaigns by uploading the files again in a new message if needed. Configure a verified sender and SMTP/Brevo provider; the source package does not include mail credentials.

In **Publish examinations → New schedule**, upload the official document before creating the draft. Review the auto-filled metadata and rows, save, then confirm publication. A document can only supply fields actually printed in it. If attaching the original file fails after saving, the created draft is retained and opens for retry. For searchable PDFs, named columns, clear course codes and printed times give the most reliable extraction. For scanned PDFs, the Docker academic image includes English Tesseract OCR; split scans into at most eight pages, and review every recognized value. Native Python runs need `tesseract` installed separately and on PATH. Nothing is published automatically.

Use **History** in the examination registry for completed, withdrawn and removed schedules. Archive a completed schedule to remove its active publication while retaining staff history. Academic calendar history includes past and archived holidays or special days. Archiving removes their effect from student schedules and retains an audit record.

AMS codes such as `SS2526` and `SW2526` appear as readable summer/winter sessions for academic year 2025–2026. They do not establish a student's numeric semester. Where AMS supplies semester 7 or VII, the app shows Year 4 · Semester 7. The separate v2.2.1 preview has versionName 2.2.1 and versionCode 20312. The retained production configuration is still 2.2.0/20311 and must be deliberately updated only when an actual production release is approved.


## v2.2.0: secondary source, regulations and continuous sessions

See [the v2.2.0 guide](docs/RELEASE-v2.2.0.md) for primary/secondary source behavior, admin or AMS operator URL management, manual grade rules, chronological season labels, removed-history restoration and Firebase setup. The original data and private encryption keys must be retained when upgrading.

Source-session defaults can be overridden by copying selected entries from `config/ams.example.env` into the existing `.private/academic.env`. Do not replace the whole private file. Both Docker compositions load the private env files directly. Restart/recreate the affected service after an environment change; service restart clears retained university cookies and requires a new source login.

The secondary portal can refresh supported published results using the same verified student identifier. It does not receive your AMS password. It cannot supply attendance or timetable when AMS is offline. Missing data is labelled and existing records remain available. Private secondary result pages and closed-app phone delivery still need acceptance with your own account and device.

## New calendar and training tools

Students open More > Semester calendar & placement training, or Semester & training in the desktop sidebar. Administrators use Operations > Semester calendar imports and Placement training. Department coordinators manage their assigned calendar scope; placement officers manage training. Assigned admin calendar/placement action permissions apply.

Create a draft, import a PDF/CSV/XLSX/DOCX/TSV/text file, review all fields, and publish. Planning imports allow 40 MB and 60 PDF pages. Docker includes Tesseract; native Windows can use local Windows OCR. Correct uncertain OCR values before saving. Templates are in docs/templates and linked in the editor. Import a roster first, then append training-classes.csv or equivalent date/time rows.

Calendar milestones display dates; Holiday rows pause that day. Enter both last instructional day and class-resumption date to pause regular classes strictly between those dates. Existing day-specific exceptions take priority. Edit and republish for changes. Archived publications leave student views.

## University and deployment checks

A valid source session refreshes without CAPTCHA. Saved-password renewal is attempted after expiry only when the student enabled remembering the connection. If AMS asks for verification, reconnect manually. Secondary published results are checked after primary work completes when automatic refresh is enabled, with a manual check in Settings > Results calculation. The secondary portal may not publish internal marks, attendance or timetable.

After dependencies are installed and the web build exists, run npm run release:check. Missing private deployment values are expected in the distributed source archive. Restore your existing private configuration and keys. Then run the configured production checks and docs/STUDENT-PILOT-v2.2.0.md. Firebase, mail, a production signing key, real university accounts and physical phones need operator acceptance before student publication.


## v2.2.1 community and preview build

Use Community > Create post for up to ten photos or one video, then choose a filter, strength, aspect layout and text styling. Failed uploads retain the draft; retry within the same composer reuses completed photos. Original media files are preserved. Use Reels for vertical playback. Older feed pages append without moving existing cards.

Authorized staff use Management > Publish post/reel and enable Official campus announcement with the Campus audience to reach active campus users, including when their own profile is private. Private/follower-only content keeps its access rules. Management > Community moderation includes content filters and the student report queue. Inspect content, enter an internal review note, and record a decision. Students can view their own report outcomes in Notifications; push still requires the existing provider configuration.

Build a local test-signed preview from PowerShell with JDK 21, Android SDK platform 36/build tools 36.1.0 and installed frontend/Android dependencies:

```powershell
npm --prefix frontend ci
npm --prefix android ci
.\scripts\android-preview.ps1 -Sdk 'C:\path\to\Android\Sdk'
node .\scripts\release-check.mjs --preview
```

The preview script defaults to android/config.v1.2.1-preview.json, builds the web assets and writes android/out/veltech-ams-mini-v1.2.1-preview.apk. It does not publish anything. Missing private configuration reported by release-check is expected in this source archive. A local preview cannot update an app signed with a different production key. Use a separate test phone/profile; preserve existing user data and private keys.

The APK connects to the configured HTTPS Campus service. The new server endpoints must be deployed with the matching source before phone users can use them. Production android/config.release.json, deployment files, signing keys and environment templates were deliberately retained. Do not run the older production-build example above expecting new release metadata: an approved production version/configuration update and the original signing key are required first.

See docs/RELEASE-v2.2.1.md, docs/PERFORMANCE-v2.2.1.md and docs/VERIFICATION.md for changes, measurements and remaining acceptance checks. Valid university sessions are reused; required CAPTCHA is not bypassed. Secondary results cannot supply fields that the university does not publish.


## v1.1.1 community upgrade and retained account tools

Community > Create opens the media studio. Choose photos/video, rotate and select Fit entire media or Fill frame. New posts use a 4:5 portrait preview; reels and stories use 9:16. Choose Fit entire media to retain the whole image or video inside that frame. Select Next: caption & audience on phones. Existing media retains its stored appearance. Reels display vertically with fitted content.

Owner administrators open People & access > View details > Permanent account deletion. Exact username confirmation and their current administrator password are required. No recovery is provided. Shared institutional records and audits remain. If the academic service or file cleanup fails, retry with the same disabled account after resolving that error. Keep operator backups under your own retention policy.

For Android, Settings > Notifications > Allow & connect phone alerts requests system permission and registers this phone with configured Firebase delivery. Phone notification settings opens OS channel controls. Production provider credentials and testing on real phones are required for closed-app acceptance.

The release label is 1.1.1 and preview code 20315, increasing over v2.1.4. The retained production configuration remains unchanged and needs an approved production version update plus the original signing key. The preview build script uses android/config.v1.2.1-preview.json. See docs/RELEASE-v1.1.1.md and docs/VERIFICATION.md.

## v1.1.1 phone and community guide

On sign-in, check the acknowledgement that the app is developed by Vel Tech students and is not the official university website. University verification still appears when required.

Community opens Feed. Use Search for a display name or unique username; Profile opens your own social profile. Posts and Reels use grids. Campus, Following, Projects and Saved are your profile collections. Edit social profile checks username availability automatically; an occupied name cannot be saved. The normal academic notification inbox stays outside the community header. Student chat remains Under development.

Reels fill the screen. Use the small fit control to switch to the entire original video; this can add black borders for wide media. Swipe/scroll to advance, tap playback/sound controls, and use the heart, comments, save and share actions. Data saver and autoplay choices remain in Settings. Saved reels appear on your profile's Saved tab.

Your story opens Camera, Gallery and Text. Camera support depends on the device/browser permission and picker. Add words, drag them on the canvas, or use Text/Look/Share to for styling and audience. Share story publishes for 24 hours. The viewer shows a segment per story; hold a navigation area to pause, use left/right for previous/next and Story options for your own management actions.

Home > Customize Home saves section visibility and order on this device. Enable Stories or Reels and move them earlier/later. Student identity and Sync stay fixed. The existing Home reels preference in social settings remains compatible with this choice.

Credit earned shows a published total first. A labelled available-course fallback is used only when explicit earned-credit fields are complete and unambiguous. Marks preserve source semesters/season labels; numeric mapping still requires a matching administrator regulation rule. Do not treat unavailable or retained records as freshly verified results.

Returning from recent apps resumes the screen and checks for committed updates; it does not replay the opening animation. Fully reopening after process death can show the splash again. Accepted Android installation closes/defer the update notice; if a download fails, retry remains visible. A preview is test-signed: use a test device/profile and retain production data and the original signing key. Matching backend deployment is necessary before distribution.

## Upgrade an existing installation

Back up the existing database, uploaded media and `.private/` directory. Extract the new source into a separate folder, then restore the existing private configuration and original keys there. Keep the same database connection, Docker project/volume mapping and media storage. Compare the files before rebuilding; do not delete database volumes or run a storage migration merely to apply this update. Deploy the matching campus/academic/web services using the existing deployment process. No production deployment, key replacement or database migration was performed for this ZIP.

## New phone features

Community uses its own phone bottom bar: Feed, Search, Create, Reels and Profile. The back-to-campus action returns to Home. People suggestions scroll horizontally. Post/reel options and Report open at the bottom. Like and Save retain optimistic rollback if the server fails. Reels on a profile/grid remain thumbnails; feed previews load only while visible.

Story Camera supports Photo and Video inside compatible WebViews/browsers. Video asks for microphone permission. Use Resume camera after backgrounding. The system camera is an explicit fallback; the app retains a short-lived owner-bound capture for activity recovery. Draft text/media are encrypted in private IndexedDB where supported. Browser storage clearing, OS eviction and force-stop behavior still need device testing. No passwords are stored in story drafts.

Credit/results records use cards on phones and tables on desktop. Missing values remain missing, with their source labels. Settings use switches or visible choices; not every multi-value setting is represented as a binary toggle.

Event managers can add registration questions at Registration & rules. Authorized event operations staff can inspect private submitted answers. Published question changes do not silently reinterpret an in-flight booking. Administrators with support permissions can customize feedback topics from the feedback inbox.

## Where the database data lives

The app uses MongoDB-compatible drivers. Setup defaults to PostgreSQL with a FerretDB MongoDB-compatible service; an Atlas setup uses MongoDB Atlas instead. The selected database is configured by `MONGODB_URI` in `.private/campus.env` and `MONGO_URI` in `.private/academic.env`. Inspect these files privately; do not paste connection credentials into messages or source control. Use the matching MongoDB-compatible client/Atlas interface for application collections. PostgreSQL/FerretDB internal storage is not the same as an ordinary relational student table layout.

Typical Campus collections include users, events, event registrations, app feedback and feedback topics; Academic stores the portal snapshots separately. Use a read-only inspection account when possible. This update has no student database dump, private uploads or university passwords in its ZIP.

## Package your own copy

After tests and a preview build:

```powershell
python .\scripts\export.py --include-preview-apk --single --output C:\path\to\delivery
```

The command creates one versioned full ZIP and includes the compiled web files. It excludes private state and signing material. The delivered release ZIP is already built; the source does not include `node_modules` or an Android SDK.
