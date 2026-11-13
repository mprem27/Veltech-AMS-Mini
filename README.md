# Veltech Mini AMS

Current release: **2.1.4**. Read [release changes](docs/RELEASE-v2.1.4.md), [run guide](README-HOW-TO-RUN.md), [verification](docs/VERIFICATION.md) and [code review](docs/CODE-REVIEW-v2.1.4.md). Phone stories now use a full-screen editor/player with reliable text display and owner controls. Community includes ordered multi-photo albums, red likes, refined reels and an explicit chat-under-development screen. Existing academic, administrator and notification functionality is retained.

Combined student, faculty and administrator workspace · **2.1.4**.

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

## Version 2.2.1

- Twelve-item cursor pages and stable append order reduce initial community work. Only the current and adjacent reel players remain mounted.
- Up to ten-photo albums, filter strength, aspect layouts, text alignment and width, retry-safe uploads and native switches improve publishing and Android use.
- Authorized official posts reach campus users; scoped overview, filtered moderation, reported-content inspection and reporter outcomes improve administration.
- Primary published grades retain complementary secondary assessment marks. Partial reports preserve older missing fields with visible provenance.
- Original logo, academic tools, package ID, data boundaries and dependencies are retained. The included APK is a local test-signed preview; production configuration and signing remain unchanged.

See [v2.2.1 changes](docs/RELEASE-v2.2.1.md) and [implementation plan](docs/BUILD-PLAN-v2.2.1.md).

## Retained v2.2.0 functionality

- Successful AMS reads renew the local session lease. Concurrent modules and independent report budgets improve responsiveness and preserve partial records.
- The official secondary results portal fills published-result gaps when AMS expires. Administrators with the assigned permission and AMS operators can update its URL.
- Semesters sort chronologically and wrap on phones. Exact administrator regulation rules can supply grade scales and map source seasons to numeric semesters.
- Optional Firebase phone push includes a private server outbox, account checks and visible delivery setup status. Firebase configuration is required; periodic checks remain available.
- Exam and calendar history can be removed and restored by authorized staff. Official student portal links are included.
- Existing Home improvements, single login, saved-password reconnect, posts/reels, reviewed exam imports, HTML email, original logo and staged animation are retained.

See [v2.2.0 changes and setup](docs/RELEASE-v2.2.0.md), [run and APK guide](README-HOW-TO-RUN.md), [Android signing](docs/ANDROID.md), and [current verification](docs/VERIFICATION.md).

The app is not affiliated with the official university portal. It reads only the data available to the student's own verified AMS account and does not bypass university login or CAPTCHA requirements.

Developed by Vel Tech Students.
