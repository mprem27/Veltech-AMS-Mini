# v1.2.4 update

Current delivery: **v1.2.4 / Android test preview 20328**. Start with [the merge/run guide](docs/UPGRADE-v1.2.4.md), [release notes](docs/RELEASE-v1.2.4.md), [code review](docs/CODE-REVIEW-v1.2.4.md) and [current verification](docs/VERIFICATION.md). Stories publish directly; only flagged post/reel checks enter review. Failed checks remain private for retry. Preserve your existing database, private configuration and production signing key. Older version notes below are historical.

# Veltech Mini AMS v1.2.2

Student-built academic and campus community application for web and Android. The original logo, Android package ID, academic functions and internal data bindings are preserved.

Read [the upgrade guide](docs/UPGRADE-v1.2.2.md), [what changed](docs/RELEASE-v1.2.2.md), [how to run](README-HOW-TO-RUN.md), [verification](docs/VERIFICATION.md), [code review](docs/CODE-REVIEW-v1.2.2.md) and [security/publication guide](docs/UPGRADE-v1.2.2.md).

The optional local moderation service requires the setup in [Moderation v1.2.2](docs/MODERATION-v1.2.2.md). Existing setup scripts retain the original stack. For v1.2.4, post/reel checks require the private worker; failed checks remain private for retry. Stories publish directly.

## Run on Windows

Install Docker Desktop with Linux containers, Node.js 22.12 or later, and PowerShell. Extract the full ZIP and open PowerShell in its `veltech-ams-mini` folder:

```powershell
.\Setup.ps1
```

Open **http://localhost:4100** after setup. Use `.\Start.ps1` and `.\Stop.ps1` for subsequent starts/stops. Setup defaults to PostgreSQL through FerretDB; Atlas remains supported. The generated `.private/` directory contains persistent configuration and keys and must remain private.

For an existing installation, back up and retain its configuration, keys, uploads and database volumes. Read the upgrade section in the run guide before replacing source. Do not initialize a new database over existing data.

## Included application

- Source for React/Vite, Campus Node API, Academic FastAPI and the existing Android shell.
- Compiled web files under `frontend/dist` in the full delivery ZIP.
- `android/out/veltech-ams-mini-v1.2.4-preview.apk` and its SHA-256 receipt.
- Community tabs above Stories, retained campus bottom navigation, consistent photo/reel cards and an embedded Reels page.
- Readable phone credit/results cards, settings switches, account identity fixes, custom event questions and admin-editable feedback topics.

The APK is a **test-signed preview** using package `in.velstudents.veltechams`, version **1.2.4 / 20328**. A compatible update to the existing installed app requires the original private signing key. The matching backend must be deployed for connected features; this delivery does not publish to production.

AMS remains the authority for student data and its CAPTCHA. A fresh student login normally verifies AMS. During a college outage, recently verified students may use bounded application access with their last verified password and a fresh app code; this does not create an AMS session. No CAPTCHA bypass, uninterrupted university session, physical-phone acceptance or impossible-to-hack guarantee is claimed.

Developed by Vel Tech Students. This is not the official university application.
