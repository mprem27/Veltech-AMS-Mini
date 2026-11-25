# Veltech AMS Mini v1.2.8

This build uses the v1.3.12 recovery project as its base. The earlier v1.2.1 ZIP uses the same AMS transport for loading and submitting the login form. This release retains the newer academic readers and corrects CAPTCHA request routing, linked profile enrichment and incomplete report updates.

## Student access

A first-time student enters their AMS credentials and completes the official CAPTCHA. The app starts report sync after successful verification. A student removed by staff can sign in through AMS to request access again. Open **Admin → People & access → Student access requests** to review the request. A fresh university sign-in after approval restores access. Removing the student again requires a new approval. A permanently deleted account gets a new workspace after approval.

## Sync and Android

Sync uses the signed-in AMS session. Completed report sections update as records arrive. Saved history stays available while missing sections are retried. If AMS requires a fresh CAPTCHA, complete it to reconnect.

Android keeps a per-student encrypted snapshot in app storage for offline access. The server database remains the source for shared campus data and synced academic records. Returning to the same verified account reuses its snapshot while fresh data loads. Events and notices are saved as read-only listings. The Android APK includes a Flutter academic summary opened from Academics. The existing academic pages display full records and downloads. Signing out clears the saved workspace. A new installation needs an online sign-in first.

The preview uses Android build number 20335. To build it locally, install Flutter 3.50.1, JDK 21, Android SDK platform 36, Build Tools 36.0.0 and 36.1.0, and NDK 28.2.13676358. Set `ANDROID_HOME` and `JAVA_HOME` before running:

```powershell
.\scripts\android-preview.ps1
```

Android updates to a production install require the original signing key. The enclosed APK uses a test key. The original production Android configuration still targets v1.3.12. When preparing a production build, align its version name with v1.2.8 and choose a build number above the latest published Android build.

## Community and moderation

Under **Admin → Community moderation → Student publishing controls**, set **Open Community to campus members** to **Paused** and save to pause Community. Academic access and administrator controls continue to work.

With automatic screening enabled and the checker ready, clean reels and posts publish automatically. Flagged submissions go to review. Approval accepts an empty note. Rejection requires a reason. Failed checks keep content private and retry when the checker is available. Stories continue to publish directly when Community is open and the user's posting permissions allow it. The [moderation deployment guide](MODERATION-v1.2.2.md) covers the existing Docker Compose overlay and model setup.

## Merge and run

1. Check out a new branch from your current deployed Git revision and make sure your working tree is clean. Extract the ZIP to a separate directory.
2. Merge the v1.2.8 source changes. Keep your server environment files, signing keys and data volumes in place. Review the diff before committing. The ZIP includes compiled web assets and the preview APK for testing.
3. Run `npm run setup` and `npm run build`. Follow [README-HOW-TO-RUN.md](../README-HOW-TO-RUN.md) for the local services and use your existing Compose files and environment settings to rebuild Campus and Academic.
4. Check the deployment's HTTPS route before testing a student login. On November 25, 2026 the public site returned Cloudflare error 1033. In the included tunnel overlay, the connector service is named `tunnel`. Run `docker compose ps` and `docker compose logs --tail=100 tunnel` with the same Compose flags and environment file used on AWS. Restore the tunnel connector and verify the HTTPS homepage before testing the official CAPTCHA and academic sync. [Cloudflare error 1033](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1033/)
