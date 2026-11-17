# Apply v1.1.2 without replacing private state

The ZIP contains the full project, `frontend/dist`, and `android/out/veltech-ams-mini-v1.1.2-preview.apk`. Extract it separately from your existing installation.

## Existing Git repository

1. Back up your repository, database, uploaded media, private configuration and original signing key. Save any uncommitted work first.
2. In your actual repository folder, run:

```powershell
git status
git fetch origin main
git switch -c update/v1.1.2 origin/main
```

Stop on errors; choose a different branch name if it already exists. Copy the extracted source changes into this branch and review the diff. Preserve `.git`, `.private`, `.env*`, original signing material, `android/config.release.json`, production Compose files/overrides and persistent media/database data. Do not copy `node_modules`, generated Android output, preview APKs or compiled `dist` into tracked source. Do not use a mirroring copy command that deletes destination files. Keep deployment-specific changes already present on `main`; resolve differences deliberately rather than replacing them with this ZIP's retained configuration.

3. Install locked dependencies and verify:

```powershell
npm --prefix frontend ci
npm --prefix services/campus ci
npm --prefix android ci
npm --prefix frontend test
npm --prefix services/campus test
npm --prefix android test
npm run build
git diff --check
git diff --stat
```

The Node/Python backend tests use isolated MongoDB databases on localhost. Use the existing test environment; do not point them at production data. Academic tests use `python -m unittest discover -s tests` from `services/academic` after installing its pinned requirements.

4. Stage only reviewed source/docs changes, commit, push the update branch and open a pull request into `main`. Do not stage secrets, database dumps, media or signing keys. No GitHub push or production deployment was performed for this delivery.

## Existing deployment

Deploy the reviewed merged source using your existing AWS/Docker process. Keep the same Compose project name, volume mapping, database connection, encryption keys, service keys, domain and TLS setup. Rebuild and recreate **both Campus and academic services** with the current frontend. The new fresh-login request field needs the matching academic service; deploying only one backend can break sign-in.

Never use `docker compose down -v` for an update. Do not run fresh setup over an existing database or change storage engines just to apply this source release. API session storage and student data need no migration introduced by v1.1.2.

An old unverified university binding can require an administrator's verified migration before AMS sign-in is usable. Do not merge accounts by matching an email address alone or replace existing encryption keys to work around a link error.

Check service health, the public `app-build.json` version, your own student CAPTCHA login, primary sync, secondary published results, logout, admin permissions, event/exam access and uploads before student rollout. AMS can require reconnection independently of the application session. The secondary portal cannot provide records it does not publish.

## Fresh local run

With Docker Desktop running Linux containers, open PowerShell in the extracted project folder:

```powershell
.\Setup.ps1
.\Start.ps1
```

Open the localhost URL printed by the script (normally `http://localhost:4100`). Setup is for a new installation. Existing installations retain their private configuration and use the upgrade procedure above.

## Android build and signing

The included test-signed preview is for a separate test device/profile. Do not uninstall a production app or clear student data to install an incompatible preview.

With JDK 21 and Android SDK platform 36 / Build Tools 36.1.0:

```powershell
$env:ANDROID_HOME = 'C:\path\to\Android\Sdk'
.\scripts\android-preview.ps1
```

For a production update, copy `android/config.v1.1.2-preview.json` to a private configuration file, restore the original key location/alias privately and confirm 20322 exceeds the published versionCode. If the live code is already 20322 or greater, select a higher code before building. Use the existing `scripts/android-prepare.mjs`, `scripts/android-build.mjs` and [Android signing guide](ANDROID.md) with that private config. Preserve package `in.velstudents.veltechams` and the original certificate.

```powershell
Copy-Item android/config.v1.1.2-preview.json .private/android-v1.1.2-release.json
# Review this private file and restore the original signing key privately first.
node scripts/android-prepare.mjs --config .private/android-v1.1.2-release.json --local-web frontend/dist
node scripts/android-build.mjs --config .private/android-v1.1.2-release.json
```

Verify APK identity, certificate, SHA-256 and an update over the existing installed app before publication. Rebuilding/deploying the website does not replace the APK bundled on students' phones. Closed-app alerts still require configured providers, device permission and physical-device acceptance.
