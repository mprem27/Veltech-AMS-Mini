# Merge and run v1.2.6

The ZIP contains the full source project, compiled web assets and `android/out/veltech-ams-mini-v1.2.6-preview.apk`. Extract it into a separate folder. Keep your original database, `.git`, private environment, encryption keys, persistent media and production signing/configuration.

## Academic update first

Update the Academic backend and Campus/backend before copying web assets or installing the preview. Read [the current source audit](AMS-COVERAGE-v1.2.6.md). Existing university sessions require one real login/CAPTCHA after an owning Academic node restart. Preserve the database and all encryption keys. A fresh optional results source is disabled until an administrator explicitly enables it; previously saved settings remain.

## Existing content checker

For the screenshot's unavailable checker, read [the AWS Compose recovery guide](MODERATION-RECOVERY-v1.2.5.md). Updating the APK alone cannot enable a server worker. Update Campus and moderation together; eligible saved service-failed submissions resume automatically once authenticated readiness succeeds. The guide distinguishes missing configuration, key mismatch, model loading/dependencies and media mounts.

Azure is not created yet. The optional [AWS/Azure plan](../deploy/multicloud/README.md) prepares later load balancing/failover without changing the live AWS/Cloudflare deployment. Run its generator only after shared-state and origin prerequisites are verified. No subscription or cloud resources were enabled.

## Merge into your existing checkout

Back up the project/database. Commit or deliberately stash your current changes first. Replace BOTH example folder paths below with your actual paths; choose the ZIP's INNER `veltech-ams-mini` folder.

```powershell
$updateSource = 'D:\extracted-update\veltech-ams-mini'
$originalProject = 'D:\your-original-project'
if (-not (Test-Path -LiteralPath (Join-Path $updateSource 'package.json'))) { throw 'Choose the inner update folder.' }
if (-not (Test-Path -LiteralPath (Join-Path $originalProject '.git'))) { throw 'Choose your original Git checkout.' }
Set-Location $originalProject
git status --short
# Continue after saving your existing work and confirming a clean checkout.
git switch -c update/v1.2.6
robocopy $updateSource $originalProject /E /XD .git .private .venv node_modules uploads downloads .campus-media .campus-releases android\private android\generated docker /XF .env .env.* *.jks *.keystore *.p12 config.release.json config.local.json local.properties keystore.properties compose*.yaml
if ($LASTEXITCODE -ge 8) { throw 'Copy failed; inspect the output.' }
npm --prefix frontend ci
npm --prefix services/campus ci
npm --prefix frontend test
npm --prefix frontend run build
git diff --check
git diff --stat
git status --short
```

This is a non-destructive copy. Do not add `/MIR` or `/PURGE`. Robocopy codes 0-7 are nonfatal. Review tracked and untracked files, including your local customizations; the copy cannot merge competing source edits automatically. Production deployment/signing files are intentionally excluded from replacement. No existing source files need deleting for v1.2.6.

Run the Campus/Academic tests against an isolated test database before staging; some suites clear their test databases. Never point tests at your deployed student database. When your review and staging checks pass, stage only intended source changes, inspect the staged diff for private files, commit and push through your normal process:

```powershell
git add .
git diff --cached --stat
git diff --cached
git commit -m 'Update Veltech Mini AMS to v1.2.6'
git push -u origin update/v1.2.6
```

Open a pull request and deploy through your existing approved process. This delivery does not push or deploy.

## Run and deploy

Node >=22.12, existing Python 3.12 academic requirements, JDK21 and the existing MongoDB-compatible database are retained. Existing Setup/Start scripts remain available for a fresh local setup. An existing installation must reuse its private configuration and volumes rather than initialize a new database.

For development, start your configured database, then the academic service from `services/academic` with `uvicorn app.main:app --host 127.0.0.1 --port 8000`, Campus with `npm --prefix services/campus start`, and web with `npm --prefix frontend run dev`. Keep your existing node routing and service environment. Use existing README-HOW-TO-RUN.md for platform setup.

Update BOTH Academic and Campus backends, then web/Android assets. Academic session owners retain process-local university sessions: restart each owning node after code update, keep node IDs/keys and routing, and expect one real CAPTCHA reconnection after restart. Do not add extra Uvicorn workers to a session-owning node. The results portal remains published-result-only.

No database migration or new paid service is required. Metadata remains in the current MongoDB/FerretDB-compatible database; binary reels/photos remain in private persistent media storage. Back up both. Multiple Campus nodes need the same persistent media view or your existing shared/object-storage design; unrelated local disks will not share uploads. Open-source components are free software, but hosting/storage/bandwidth and managed free-tier quotas are not unlimited.

## Content checking policy

Stories now publish directly; no admin/model pre-review. Posting restrictions, ownership checks and known restricted-media quarantine remain active.

Posts/reels require complete model checks while screening is enabled. Clean checks publish automatically, flagged checks enter private review, and incomplete/service-failed checks remain private in Failed checks for retry. Authors have Retry check; moderators can retry after restoring the service. The server rejects retries until private worker URL/key configuration is present.

Only an administrator with Moderation update access can change **Moderation -> Local content screening -> Check posts and reels before publishing**. Save the policy to apply it. The audit records the change. Disabling it permits direct post/reel publication and eligible unscanned queue recovery; already flagged jobs remain held, and restricted child-safety media stays quarantined. New profile/event uploads retain separate asset validation. The existing optional automatic-rejection policy still applies when explicitly enabled by an admin.

Use the existing MODERATION-v1.2.2.md guide for pinned models, runtime, private media mount, secret/service environment and deployment overlay. Model weights are not in this ZIP. If moderation is already deployed, retain your working configuration. If first enabling it, review/copy its three opt-in files from the ZIP individually (`compose.moderation.yaml`, `docker/moderation.Dockerfile`, `docker/campus.moderation.Dockerfile`), merging local changes instead of overwriting production configuration. Neither a frontend copy nor an APK can start the worker on your server.

## Android and permissions

Test preview: 1.2.6 / code20330 / package `in.velstudents.veltechams`. It is signed by the same local test certificate as previous previews. A production-installed app accepts an update only with its original signing key. Use a test device/profile for this preview; do not uninstall a student's production app to force compatibility.

Build a preview using JDK21 and SDK platform36/build-tools36.1.0:

```powershell
.\scripts\android-preview.ps1 -Sdk 'C:\path\to\android-sdk'
```

First native open shows Set up your app after the launch screen. Students choose notifications/camera/mic and optional location, then Android prompts for selected permissions. Not now/denial does not block login. Setup streams stop immediately and no location is saved. The setup marker is device-wide, so Recents/camera return does not prompt again; app data clearing/reinstallation may reset it. Use the relevant feature/Android settings to grant a denied permission later.

Enabling permission alone does not configure push delivery. Existing notification settings, eight tones, quiet hours and Android channel choices remain. Closed-app immediate notifications require your configured push provider; periodic inbox jobs are OS-scheduled and can be delayed by battery policy. Force-stop prevents background delivery until reopening.

## Staging acceptance

1. Compare app versus official AMS for representative students: all offered semesters/selectors/pages, attendance summary/class records, unit tests, assignments, lab/internal/final marks, zero/unpublished values and result attempts. Unknown/unavailable pages must remain explicitly incomplete. Check reconnection and primary outage behavior.
2. Compare published results from the results portal with the correct student/node. It must not overwrite unrelated attempts or claim primary-only records.
3. Post a clean story: it should be immediately readable with no review item. Check archive and author-only paginated Seen by. Check media pan/zoom, draggable/pinch text and editor/video controls on phones and desktop.
4. Test clean/flagged/failed post/reel model cases, all album photos and overlay text, author retry, admin-only policy switch, posting restrictions, quarantine, report/removal and event/profile uploads.
5. On physical Android phones test first-open permission grant/denial/Not now, system settings, camera capture/return, Recents/process death, keyboard, scroll, themes/large text, notifications and original-key release signing.

Executed tests and remaining limitations are documented in VERIFICATION.md. An explicitly authorized open account was inspected read only. Private source captures and credentials are excluded from this delivery.

## Retained functionality

- New CAPTCHA challenge failover is bounded, but completing an existing CAPTCHA/login/refresh never moves to another session-owning Academic node. Losing that owner requires reconnecting; it is not a university session bypass.
- Tap the empty story canvas for the source chooser; select Camera, Phone gallery or Text. Tap media/text to type; dragging/pinching should retain its gesture. Your story opens its published moment; the separate plus adds another.
- Keep the source model pins. New text normalization and labelled-score auditing do not claim new trained models or perfect Tamil/Hindi/mixed-language accuracy.
- Azure/global failover requires the actual second origin, shared database/secrets/media, certificates and an available edge. The generated plans have not been applied or live failure-tested.

The selected v1.2.6 path uses free/open-source software and generates no paid Cloudflare Load Balancing plan. Hosting/media usage can still have costs; see FREE-SELF-HOSTING-v1.2.5.md.
