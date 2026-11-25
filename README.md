# v1.2.6 academic extraction update

Current version: **1.2.6 / Android preview 20330**. Read [merge/run instructions](docs/UPGRADE-v1.2.6.md), [source coverage and limitations](docs/AMS-COVERAGE-v1.2.6.md), [release notes](docs/RELEASE-v1.2.6.md) and [verification](docs/VERIFICATION.md). Original logo, package, stored data and production configuration are preserved. The ZIP includes a matching test-signed APK. Older notes below describe previous releases.

# v1.2.5 update

Current delivery: **v1.2.5 / Android test preview 20329**. Read [the merge/run guide](docs/UPGRADE-v1.2.5.md), [AWS content-check recovery](docs/MODERATION-RECOVERY-v1.2.5.md), [release notes](docs/RELEASE-v1.2.5.md) and [verification](docs/VERIFICATION.md). The unavailable-checker screenshot requires the server worker to be configured and ready; an APK alone cannot enable it. Saved eligible checks resume automatically after recovery. Stories remain direct. [AWS/Azure planning](deploy/multicloud/README.md) is opt-in; Azure is not created and no live routing was changed. The new features use free/open-source software and no paid AI or load-balancing service; read [hosting limits](docs/FREE-SELF-HOSTING-v1.2.5.md). Preserve your private configuration, data and production signing key. Older notes below are historical.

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
- `android/out/veltech-ams-mini-v1.2.5-preview.apk` and its SHA-256 receipt.
- Community tabs above Stories, retained campus bottom navigation, consistent photo/reel cards and an embedded Reels page.
- Readable phone credit/results cards, settings switches, account identity fixes, custom event questions and admin-editable feedback topics.

The APK is a **test-signed preview** using package `in.velstudents.veltechams`, version **1.2.5 / 20329**. A compatible update to the existing installed app requires the original private signing key. The matching backend must be deployed for connected features; this delivery does not publish to production.

AMS remains the authority for student data and its CAPTCHA. A fresh student login normally verifies AMS. During a college outage, recently verified students may use bounded application access with their last verified password and a fresh app code; this does not create an AMS session. No CAPTCHA bypass, uninterrupted university session, physical-phone acceptance or impossible-to-hack guarantee is claimed.

Developed by Vel Tech Students. This is not the official university application.
