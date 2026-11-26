# v1.2.9 desktop and Android workspace preview

## Preview the website

From the project root in PowerShell, run the following commands. The local workspace works with the frontend alone on localhost or an HTTPS origin. Use the existing deployment guide to run the Campus and academic backends for authenticated Community and live web AMS sync.

```powershell
npm --prefix frontend ci
npm --prefix frontend run build
python -m http.server 5177 --bind 127.0.0.1 --directory frontend/dist
```

Open `http://127.0.0.1:5177/#/academic-workspace`. Create a workspace or select temporary mode, import the sample CSV in LOCAL_FIRST_AUDIT.md, save it, reload and unlock the persistent workspace. Use the existing app endpoints to verify the Campus account path and AMS permissions against staging.

## Android

The source ZIP includes a test-signed preview APK in `android/out`. The application ID remains `in.velstudents.veltechams`. A production installation may require its established signer for in-place updates. Use a test device or emulator with no conflicting production installation. Back up existing academic records before changing installations or clearing app data. APK Community connects to the configured Campus HTTPS endpoint. The bundled Academic workspace opens without a server connection.

## Verification

The frontend production build passed. All 613 frontend tests and 28 Android tests passed, including encrypted vault handling and route isolation. A synthetic attendance record was entered, saved, reloaded and unlocked against the built website in Chrome without any Campus API requests. The test used synthetic records and a temporary browser profile.

## Release gates

- The AMS server connection and live new-student web sign-in require a successful end-to-end check in the target environment where AMS accepts that server. Exact live coverage depends on what the portal publishes and which modules the signed-in account can view.
- Campus access continues through existing accounts and administrator provisioning. New independent Community registration and migration of AMS-only credentials require their own verified identity path.
- The passphrase vault runs in IndexedDB on web and Android. Native Room and Keystore storage, a direct authorized AMS integration if one becomes available, new cloud schedulers and traffic routing, and production rollout are separate phases.
- The checked-in deployment files, database providers and production signing configuration remain the deployment sources.
