# Veltech Mini AMS

Current release: **2.2.0**. Read [release changes](docs/RELEASE-v2.2.0.md), the [run guide](README-HOW-TO-RUN.md), [verification](docs/VERIFICATION.md) and [student pilot steps](docs/STUDENT-PILOT-v2.2.0.md). New work covers remembered AMS-session renewal, post-AMS secondary checks, reviewed calendar/training imports, private batch assignments, personal completed-exam history, More navigation and Android icon/splash fixes.

Combined student, faculty and administrator workspace · **2.2.0**.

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

## Version 2.2.0

- Successful AMS reads renew the local session lease. Concurrent modules and independent report budgets improve responsiveness and preserve partial records.
- The official secondary results portal fills published-result gaps when AMS expires. Administrators with the assigned permission and AMS operators can update its URL.
- Semesters sort chronologically and wrap on phones. Exact administrator regulation rules can supply grade scales and map source seasons to numeric semesters.
- Optional Firebase phone push includes a private server outbox, account checks and visible delivery setup status. Firebase configuration is required; periodic checks remain available.
- Exam and calendar history can be removed and restored by authorized staff. Official student portal links are included.
- Existing Home improvements, single login, saved-password reconnect, posts/reels, reviewed exam imports, HTML email, original logo and staged animation are retained.

See [v2.2.0 changes and setup](docs/RELEASE-v2.2.0.md), [run and APK guide](README-HOW-TO-RUN.md), [Android signing](docs/ANDROID.md), and [current verification](docs/VERIFICATION.md).

The app is not affiliated with the official university portal. It reads only the data available to the student's own verified AMS account and does not bypass university login or CAPTCHA requirements.

Developed by Vel Tech Students.
