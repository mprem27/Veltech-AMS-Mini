# Veltech Mini AMS 2.3.6 — Run guide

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

Use the single sign-in screen and your own university username and password. The app reuses an existing verified workspace password when supported. Otherwise, it signs in to AMS and asks for the university challenge only if AMS returns one. CAPTCHA and other university verification remain in control of the university portal.

The Home **Sync** button starts a refresh directly on Home. If AMS access expired, reconnect in the dialog on the same page; it does not send you to Settings.

After sign-in, the app keeps a short-lived authorized AMS session for source refresh. It checks sync progress every second while a refresh is running and shows each updated section as the saved records arrive. Automatic AMS requests are limited to a two-minute minimum while the app is open, connected and visible. Manual sync uses the same limit. If the portal is slow, unavailable or asks you to sign in again, previously saved records remain available.

The university may change its login page, challenge or data layout. Live sign-in and data availability require a working university session and cannot be confirmed without the student's own credentials and the university service being available.

## Student marks and results

Open **Academics → Marks** for unit tests, mid-terms, lab, assignment and internal marks. Reports retain the source semester and examination session. Semester labels map semesters 1–2 to Year 1, 3–4 to Year 2, and so on. A `?` from the source is shown as **Not published**, not as a mark. Missing data remains visibly unavailable rather than being calculated from unrelated fields.

## Admin and faculty publishing

Sign in with the administrator account created during setup. Open **Management → Publish post** or **Publish reel**. All active administrator roles can publish their own images, posts and reels. Student and faculty accounts use Community → Create. Moderating others, editing academic records and changing access remain governed by assigned administrative permissions. The composer validates image/video types and size and publishes into the student Community feed. Reels require a video. Existing campus notices remain in **News & notices**.

## Phone notifications

Enable system or browser alerts in **Settings → Notifications** and allow the permission on the device. The Android APK shows foreground notifications and schedules cached-inbox checks after closing the app. Android permits periodic background jobs at a 15-minute minimum and may delay them for battery saving. A valid signed-in session and network connection are required; force-stopping the app pauses jobs until reopening. Quiet hours and silent mode apply to background notifications. Choose the Android channel sound with **Choose Android notification sound**; chime/bell/soft and volume control the sound while the web app is open. Browser/PWA background push requires configured VAPID provider keys and a subscription in Academic notifications.

## Included Android preview APK

This package includes `android/out/veltech-ams-mini-v2.3.6-preview.apk`. It is a compiled, signature-verified **test-signed preview**, built for the configured app origin `https://app.veltech-mini-ams.me`. Install it on a test device without an existing differently signed copy. It cannot update the distributed v2.3.5 APK without the original release signing key; do not uninstall a live copy just to install this preview. Connected features need the updated backend deployed at the configured origin. Signing verification does not establish physical-phone runtime acceptance.

Rebuild a preview with JDK 21 and the Android SDK:

```powershell
$env:ANDROID_HOME = "C:\path\to\Android\Sdk"
.\scripts\android-preview.ps1
```

## Exam document imports

Upload a text PDF, XLSX workbook, DOCX Word table, CSV, TSV or delimited UTF-8/UTF-16 text file. Use Course Code, Course Title, Date, Start Time and End Time columns. Common subject headers, named months and AM/PM times are supported. Every import remains a draft for staff review. An unreadable or empty extraction keeps the existing draft. Photographs, scanned PDFs and arbitrary binary files require OCR/conversion first; the app does not invent marks, dates or course codes from unreadable files.

## Build the release Android APK

The project uses a native Android Activity with the shared React screens bundled into Android System WebView. Website/PWA deployment and APK delivery are separate.

Building a signed update requires the existing `velstudents-release.keystore` and alias, JDK 21, Android SDK platform 36 and Build-Tools 36.1.0. The source ZIP intentionally does not include the keystore or passwords. Keep the same signing key and package ID `in.velstudents.veltechams` for an in-place update.

After restoring the existing key privately, from the project root:

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
npm --prefix frontend ci
npm --prefix frontend run build
npm --prefix android ci
npm --prefix android test
node .\scripts\android-prepare.mjs --config .\android\config.release.json --local-web frontend\dist
node .\scripts\android-build.mjs --config .\android\config.release.json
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
