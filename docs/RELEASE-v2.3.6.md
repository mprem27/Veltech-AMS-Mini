# Release 2.3.6

Combined student, faculty and administrator app. Android package `in.velstudents.veltechams`; version `2.3.6`; version code `20308`. The configured app origin and application signing identity remain the same as version 2.3.5.

## Changes

- Consolidated login into one sign-in form. The backend accepts the existing app password when it is verified and otherwise follows the authorized AMS sign-in path. The browser displays the university challenge only when AMS requires it.
- Removed unmounted FastAPI aliases and an unused live-data route that were not connected to the public campus API.
- Aligned live sync UI with the existing owner-bound sync job. Progress checks run once per second while sync is active; requests to fetch new AMS data are limited to a two-minute minimum. Hidden/offline tabs pause refresh, and the previous successful records are retained after failures.
- Updated result and marks semester labels to show year and semester, including Roman source semester names. Unknown `?` marks display as unpublished.
- Corrected the logo animation timing so the cap, swooshes, calendar emblem and title finish before the splash screen fades. The same React splash is bundled for web and Android.
- Added separate administrator post and reel publishing actions. A dedicated Community publishing grant controls navigation, quick actions and protected routes; event administrator and news editor presets include post/reel creation.
- Bumped app/web/Android metadata to 2.3.6 and Android code 20308, with versioned logo and icon paths.
- Excluded local database dumps from source ZIP exports.

## Login and refresh limits

This app does not remove, solve or bypass AMS CAPTCHA or other university verification. If the university changes its login page, requires new verification, or becomes unavailable, the app keeps previously saved records and reports that the account needs attention.

The one-second interval applies to sync progress checks while the data job is running. It does not submit credentials or start a new university request every second. AMS fetches are subject to the app's two-minute minimum and upstream availability.

Native Android inbox notifications work while the app is open after notification permission is granted. Background push while the Android app is closed requires the deployment's push subscription/provider configuration.

## Build and verification

From the project root:

```powershell
npm --prefix frontend test
npm --prefix services/campus test
npm --prefix android test
npm run build
```

For a signed APK, restore the existing release keystore privately and follow [the Android build guide](ANDROID.md). The keystore and passwords are not included in the source ZIP. The signed APK must use version code `20308` and the same signing certificate as the distributed 2.3.5 APK.

Automated checks do not establish live AMS access, production deployment, push-provider delivery or physical-phone acceptance. Record the results of the local test and build commands here before distributing a signed APK.
