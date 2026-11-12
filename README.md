# Veltech Mini AMS

Combined student, faculty and administrator workspace · **2.1.0**.

Veltech Mini AMS is a student-built web app and Android WebView app for attendance, timetables, marks, campus notices, events and student community features. The Android package keeps the existing application ID. A release update requires your original signing key; the included preview is test-signed. Website/PWA updates and signed APK updates are separate.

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

## Version 2.1.0

- Home shows subject attendance and today's classes directly, with Sync now above the student profile. The duplicate overall percentage card is removed.
- One login flow verifies AMS and requests CAPTCHA only when the university requires it. A valid session is reused; optional encrypted remembered credentials make reconnect ask only for CAPTCHA when possible.
- Marks and results use readable academic years and source sessions. Numeric semesters retain their real year mapping. Unknown marks remain unpublished.
- Staff can preview text or sanitized HTML emails, add labelled links and attach private files. Student password recovery points to official AMS; app resets are limited to assigned staff roles.
- Examination PDFs can populate an unsaved draft's rows and explicitly printed metadata. Scanned PDF OCR is included in the Docker academic service, with mandatory review before publishing.
- Completed exam schedules and past or archived calendar entries have history views. Admins retain posts and reels publishing controls.
- The original logo and full centre emblem are preserved. The staged logo reveal runs in web and Android without additional lights or particles. Manrope is bundled for both interfaces.

See [v2.1.0 changes and login design](docs/RELEASE-v2.1.0.md), [run and APK guide](README-HOW-TO-RUN.md), [Android signing](docs/ANDROID.md), and [current verification](docs/VERIFICATION.md).

The app is not affiliated with the official university portal. It reads only the data available to the student's own verified AMS account and does not bypass university login or CAPTCHA requirements.

Developed by Vel Tech Students.
