# Merge and run the v1.3.12 recovery build

## Preserve your current deployment

This archive contains the full project from the inspected GitHub main snapshot plus the documented recovery changes. Keep your own `.git`, `.env` and `.private` files, persistent database/media volumes, original production signing keys, production origin and release settings. Do not copy an archive over uncommitted local changes without reviewing them. Do not remove database volumes when upgrading.

1. Extract the ZIP to a separate folder.
2. In your original Git checkout, commit or stash your own changes and run `git switch -c update/ams-access-recovery`.
3. Compare the extracted `veltech-ams-mini` directory with the checkout. Copy/reconcile the updated source and new files into the same relative paths. Use `git diff --stat`, `git diff --check` and `git diff` to review the merge.
4. Install dependencies with `npm run setup`. Run frontend and Campus tests; backend integration tests need an isolated MongoDB. Run the Academic tests from its Python environment.
5. Commit and push your reviewed branch. Rebuild the application services using your existing Compose files, environment options and deployment process. The archive does not deploy itself.

See `RECOVERY-BUILD-v1.3.12.md` for the change list. In particular, the shared `college-connection.mjs`, Campus recovery routes/services and frontend controller/components must be merged together. A release patch derived from the inspected GitHub snapshot is also supplied with the local delivery; apply it only after `git apply --check` passes against your own base.

## Local commands

Configure the existing environment templates with your own MongoDB URI, persistent internal service/encryption keys and administrator credentials. These application secrets are required even though there is no college API key. Keep them private.

```powershell
npm run setup
npm --prefix frontend run dev
# Separate terminal, with Campus environment configured:
node services/campus/campus/server.js
# Separate terminal, inside services/academic with its Python environment:
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

The existing root README and setup scripts describe the complete dependency and database setup. Students use the single login form. If normal AMS access is accepted, the existing official CAPTCHA and synchronization flow are retained. If source access is refused, only eligible previously verified application accounts can use the explicitly labelled app access recovery code. Staff continue to use their provisioned application sign-in.

## Android preview

The ZIP includes `android/out/veltech-ams-mini-v1.3.12-preview.apk`, version 1.3.12, code 20334, original package `in.velstudents.veltechams`. It is signed with the existing test certificate. It cannot update a production-signed installation using a different certificate. A production APK must use your original private signing key and reviewed production version configuration; this update does not publish one or modify production signing settings.

To reproduce the preview, install JDK 21 and the existing documented Android SDK packages, set ANDROID_HOME, then run `scripts/android-preview.ps1`. The new preview config is present and web/package version metadata agree.

## After deployment

Check an existing verified account, a staff account, disabled-account rejection and a new account while observing the correct source state. On refusal, the app must retain old sync timestamps, show saved records and offer the official browser link; it must not claim new records were fetched. On a permitted fresh university login, complete the real university CAPTCHA and compare attendance, marks, results and other reports against the official account before wider student rollout.

A university refusal is not fixed by changing the database, creating fake college API keys, retrying every second or disabling certificate verification. No such workaround is included. Optional content moderation remains a separately configured self-hosted service from the existing project; this update adds no paid dependency.
