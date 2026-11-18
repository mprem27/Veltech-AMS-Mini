# Merge and run v1.2.3

The ZIP is a complete project with built web assets and a test-signed APK. Extract it into a separate folder first. Your Git checkout may be anywhere on your computer; use its actual path below. Preserve your database, `.git`, private environment files, persistent encryption keys, media, production configuration and signing keys.

## Merge into your existing Git checkout

Back up the database and project. From your ORIGINAL checkout, commit your existing work (or deliberately stash it) so `git status --short` is clean, then create a branch:

```powershell
Set-Location 'D:\your-original-project'
git status --short
git switch -c update/v1.2.3
```

Set the source to the extracted ZIP's INNER `veltech-ams-mini` folder. These example paths must be replaced with your real paths:

```powershell
$updateSource = 'D:\extracted-update\veltech-ams-mini'
$originalProject = 'D:\your-original-project'
if (-not (Test-Path -LiteralPath (Join-Path $updateSource 'package.json'))) { throw 'Choose the inner project folder.' }
if (-not (Test-Path -LiteralPath (Join-Path $originalProject '.git'))) { throw 'Choose your original Git checkout.' }
robocopy $updateSource $originalProject /E /XD .git .private .venv node_modules uploads downloads .campus-media .campus-releases android\private android\generated docker /XF .env .env.* *.jks *.keystore *.p12 config.release.json config.local.json local.properties keystore.properties compose*.yaml
if ($LASTEXITCODE -ge 8) { throw 'Copy failed. Review robocopy output.' }
```

Robocopy exit codes 0-7 indicate successful copy/no fatal copy failure. This is a non-destructive copy; do not add `/MIR`, `/PURGE` or delete your original project. Production Docker/Compose files and signing configuration are excluded from replacement. Review existing untracked files as well as the diff.

Copy these THREE NEW opt-in deployment files individually after reviewing their contents. They add moderation without overwriting your existing Docker/Compose configuration:

```powershell
Copy-Item -LiteralPath (Join-Path $updateSource 'compose.moderation.yaml') -Destination (Join-Path $originalProject 'compose.moderation.yaml')
Copy-Item -LiteralPath (Join-Path $updateSource 'docker\moderation.Dockerfile') -Destination (Join-Path $originalProject 'docker\moderation.Dockerfile')
Copy-Item -LiteralPath (Join-Path $updateSource 'docker\campus.moderation.Dockerfile') -Destination (Join-Path $originalProject 'docker\campus.moderation.Dockerfile')
```

If any of these already exists with your own changes, compare/merge it before copying. The new Campus Dockerfile follows the supplied project layout and installs ffprobe. Adapt it to any custom deployment adjustments in your original Dockerfile; do not discard production customizations.

```powershell
Set-Location $originalProject
npm --prefix frontend ci
npm --prefix services/campus ci
npm --prefix frontend test
npm --prefix frontend run build
git diff --check
git diff --stat
git status --short
```

Review `git diff` and the new files. Run the Campus integration suite against an ISOLATED test MongoDB, and the academic suite with its existing Python requirements before production deployment. Use [the moderation guide](MODERATION-v1.2.2.md) to configure the new worker; copying frontend files alone cannot enable server moderation.

When your review and staging checks pass:

```powershell
git add .
git diff --cached --stat
# Inspect the staged changes and confirm no private files or model weights were added.
git commit -m 'Update Veltech Mini AMS to v1.2.3'
git push -u origin update/v1.2.3
```

Open a pull request and merge/deploy through your existing approved process. This delivery has not pushed, merged or deployed anything. Use the SAME existing database URI, volumes, keys and cloud settings; never replace them with example or newly generated development credentials.

## Run locally

Keep your existing configured MongoDB/FerretDB and private environment. Install Node >=22.12 and Python 3.12; install the existing academic requirements in their virtual environment. Start the academic service from `services/academic` with `uvicorn app.main:app --host 127.0.0.1 --port 8000`, Campus with `npm --prefix services/campus start`, and Vite with `npm --prefix frontend run dev`. Existing root Setup/Start scripts retain their original deployment workflow; they do not automatically opt into moderation.

Primary AMS login/reconnection keeps the university CAPTCHA. Missing university records cannot be fabricated during an outage; the last verified records and timestamps remain available. Secondary results retain their existing authentication and scope. No CAPTCHA bypass was added.

## Android and notifications

Use `android/out/veltech-ams-mini-v1.2.3-preview.apk` for testing, version 1.2.3/code20327/package `in.velstudents.veltechams`. It is test-signed and cannot replace an app signed by a different production key. Do not uninstall a student's app to force compatibility; use a test profile/device and build a production update with the ORIGINAL signing key through your normal approved release process. `android/config.release.json` is intentionally preserved.

Rebuild with JDK21, Android SDK platform36/build-tools36.1.0:

```powershell
.\scripts\android-preview.ps1 -Sdk 'C:\path\to\android-sdk'
```

Settings -> Notifications provides eight tones, preview, volume, sound/silent switches and quiet time. Save preferences after selecting a tone. Android uses a separate channel per tone; users can override sounds in Android settings. Background volume is controlled by Android; the in-app volume slider controls foreground previews. Immediate closed-app alerts still need the EXISTING phone-push provider configured. Periodic native inbox jobs are OS-scheduled at approximately fifteen minutes, can be delayed by battery policy, and stop after force-stop until reopening. No one-second closed-app delivery promise is made.

Before student release, validate your staging deployment, representative real AMS records/CAPTCHA, real OCR languages, full media moderation, restricted roles, appeals/removal, physical-phone permission/notification delivery and original production signing. See the verification report for what was actually checked locally.

## Account deletion hotfix

If deletion showed “Academic workspace ownership does not match”, merge the corrected backend files and deploy BOTH services as described in [the account deletion fix](ACCOUNT-DELETION-FIX-v1.2.2.md). No APK update or manual database ownership change is needed.

## v1.2.3 backend rollout

Deploy the updated Academic AND Campus source together through your existing staging/release process. Restart each Academic node after updating its code; retained university HTTP sessions are process-local, so students may need one new CAPTCHA after that restart. Keep the durable Campus-to-Academic ownership link and existing node IDs. Use one Academic process per session-owning node; do not increase Uvicorn workers as a substitute for routing. Secondary published-result requests now use the same saved node as the verified primary connection.

There is no database migration or new paid database requirement. Keep your existing database URIs, volumes, encryption keys and signing key. The supported self-hosted PostgreSQL/FerretDB option uses open-source components; server/storage/network costs and managed-provider free-tier quotas still depend on your hosting. A database change alone cannot repair a missing university report page.

The optional moderation service from v1.2.2 must be configured and running for automatic ML checking. Existing model weights stay in private deployment storage, outside this ZIP. Use the supplied v1.2.2 moderation guide for pinned model downloads, runtime resources, worker configuration, readiness and deployment overlay. Clean stories, posts and reels publish automatically after a successful check; flagged/uncertain content goes to review. Failed checks remain private, retry, and require staff attention after the existing retry budget. No manual administrator approval is needed for a clean, fully checked story. Do not disable screening to work around an unavailable model service.

Post, reel and story text/emoji stickers are stored as validated appearance metadata. They render inside this application; downloading the original media does not bake the overlays into the file. Up to eight extra layers, 120 characters per layer and 600 extra characters in total are supported. Album appearance applies to the album; independent per-photo edits, licensed music, native AR effects and direct messaging are not added in this patch.

## Staging acceptance

1. Sign in with an authorized test student and the real primary CAPTCHA; compare official row counts and marks for every available semester/report/page against this app. Include students with internal, lab, assignment, supplementary/reappearance and summer/winter histories. Check a zero mark and an unpublished mark separately.
2. Interrupt the university connection partway through a refresh. Confirm saved values remain marked as retained/previous and that reconnecting completes missing pages. During a university outage the app can show saved records; it cannot create unavailable official records or bypass university authentication.
3. Verify the results portal with the same verified student identifier and exact node ownership. It supplements published results only; primary AMS remains necessary for attendance, timetable and internal marks.
4. Check clean and flagged story/post/reel uploads against your deployed model worker; clean content should appear automatically, flagged content should stay private. Check every image of an album, overlay text, video frames, OCR/audio coverage and failed-service retries.
5. On physical Android phones test camera permission, photo/video capture, gallery return, system-camera recovery, Recents, process death, low-memory recovery, drafts, viewer sheet, swipe/tap/hold, notifications and your original-key production build. Test-signed previews are for a test device/profile.
6. Review your Git diff and private configuration, back up the existing database, then deploy through your established process. No remote deployment, Git push, signing-key change or student-data migration was performed for this delivery.
