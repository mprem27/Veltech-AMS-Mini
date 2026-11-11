# Veltech Mini AMS

Combined student, faculty and administrator workspace · **2.3.6**.

Veltech Mini AMS is a student-built web app and Android WebView app for attendance, timetables, marks, campus notices, events and student community features. The Android package keeps the existing application ID and signing identity. Website/PWA updates and signed APK updates are separate.

## Run on Windows

Install Docker Desktop and Node.js 22.12 or later. In PowerShell, from the project root:

```powershell
.\Setup.ps1
```

When setup finishes, open **http://localhost:4100**. To start or stop later:

```powershell
.\Start.ps1
.\Stop.ps1
```

Setup generates local secrets and configuration in `.private/`. Keep that directory private and retain its keys for later restarts. It is intentionally excluded from source archives.

For a development frontend server, keep the backend running and use:

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

Open **http://localhost:5173**. See [the full run guide](README-HOW-TO-RUN.md) for backend, APK and sync details.

## Version 2.3.6

- One sign-in form uses the linked AMS session; the app shows a challenge only when the university requests it.
- AMS sync progress is checked every second while a refresh is running. New source requests use a two-minute minimum and keep the last successful records if a refresh fails.
- Test, assignment, lab and internal marks are grouped by year and semester. Unknown `?` marks display as unpublished.
- The logo splash animation now completes on web and Android before the screen opens.
- Administrators with Community publishing access can create posts and reels from their management workspace; limited-role access is checked before either composer opens.

See [2.3.6 changes, verification and release notes](docs/RELEASE-v2.3.6.md), [Windows upgrade guidance](docs/V2-UPGRADE.md), [Android build and signing](docs/ANDROID.md), and [verification limits](docs/VERIFICATION.md).

The app is not affiliated with the official university portal. It reads only the data available to the student's own verified AMS account and does not bypass university login or CAPTCHA requirements.

Developed by Vel Tech Students.
