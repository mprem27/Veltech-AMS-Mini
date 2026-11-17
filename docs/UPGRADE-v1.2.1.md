# Install and run v1.2.1

This release preserves the project layout, original logo and Android package `in.velstudents.veltechams`. The requested release name is 1.2.1; Android preview code 20325 increases over the earlier 1.3.4 preview. Compare Android version codes when checking for updates.

## Update an existing checkout

1. Back up the database and your project folder. Keep existing environment files, persistent encryption keys, media storage, private credentials and production signing files.
2. Extract the new ZIP into a separate folder. Copy its source files into your checkout, reviewing the diff. Exclude `.git`, `.env*`, `.private`, uploads, databases and signing files from replacement. Do not use a destructive mirror command.
3. Run `npm --prefix frontend ci` and `npm --prefix services/campus ci` from the project root. In the academic service's existing virtual environment, run `python -m pip install -r services/academic/requirements.txt`.
4. Install a maintained FFmpeg package that includes **ffprobe** on each Campus API host. Check `ffprobe -version`. If it is outside PATH, set `CAMPUS_FFPROBE` to its absolute executable path in the service environment. Restart the service after changing its environment. Official references: [download options](https://ffmpeg.org/download.html), [ffprobe documentation](https://ffmpeg.org/ffprobe.html).
5. Start your existing MongoDB and academic service with their existing private configuration. From `services/academic`, run `uvicorn app.main:app --host 127.0.0.1 --port 8000`. Start Campus with `npm --prefix services/campus start`. Run `npm --prefix frontend run dev` for local development. See the root run guide for the existing production setup and port options.
6. Build web assets using `npm --prefix frontend run build`. Deploy the matching Campus and academic source with the web build; deploying only the frontend will not enable the new API routes. This archive does not deploy anything automatically.

The new collections and indexes initialize with Campus startup. Existing academic rows are retained when a source section fails. Explicit selector identities replace an ambiguous legacy copy only for the matching course, report and term.

## Primary login and academic records

Use the official university CAPTCHA at primary AMS sign-in and reconnection. A missing code must be reloaded; repeated rejected codes never authenticate an unverified student. Existing valid university sessions continue to be reused. Guarded outage access applies only to eligible, previously verified accounts and does not create a university session or fetch unavailable records.

Secondary results checks retain their existing portal login flow. They do not provide missing AMS attendance, timetable or internal marks. Source outages cannot be repaired by inventing data: keep the last verified records and their timestamps until a successful source refresh.

## Community publishing

- Student posts and reels are **private submissions pending review**. Caption checks reject some explicit adult terms; they are not an image/video classifier. An administrator must inspect content before approval. No AI moderation provider is configured by default.
- Open **Admin → Community moderation → Pre-publication review**. Review the entire attachment and caption, then approve or reject with a reason. Reviewers need `moderation: view, update`; removal of published content requires `moderation: delete`. Existing limited moderator roles are not silently granted additional rights.
- **Student publishing controls** can pause posts/reels for everyone, or find one student by username/VTU and pause that student's publishing. The video limit defaults to **90 seconds**, with an administrator range of **15–180 seconds**. The existing 25 MB video limit remains.
- The server probes video duration before accepting the file and rechecks duration/ownership at approval. Missing ffprobe fails closed with a clear setup message. It is not included as a bundled binary. In multi-server deployments, install it on every upload host and retain the existing shared database/media configuration.
- A review in progress cannot be taken over just because it is slow. If a Campus process died mid-review, the database operator must first stop/drain all Campus workers, reset only the affected `approving` submission to `pending`, restart workers and review it again. Never reset a live worker's review.
- Student edits also require review. The approved version stays visible until approval. Recent submission states appear in the composer; review outcomes reach the existing notification inbox. Older legacy posts may need recreation rather than an unsupported edit.

## Android preview

`android/out/veltech-ams-mini-v1.2.1-preview.apk` is a **test-signed preview**, not a production-signed update. Preserve existing user data. Use a test device/profile if its signing identity differs from your installed application. A production update requires the original private signing key and an approved production build; the retained production configuration has not been overwritten.

To rebuild, install JDK 21, Android SDK platform 36 / build-tools 36.1.0 and run:

```powershell
.\scripts\android-preview.ps1 -Sdk 'C:\path\to\android-sdk'
```

The updater displays measured progress and slow-network feedback inside Android, while retaining package/signature/hash checks. Browser downloads remain visible in the browser's Downloads UI. Native reels start with sound; browsers can require a tap and fall back to muted playback. Only the active foreground reel should play.

Before releasing to students, verify a real CAPTCHA login, all the student's source term/report selections, marks and percentage against AMS, policy changes, approval/removal, actual camera/Recents behaviour and closed-app notification delivery on physical phones. The university, notification provider and production environment are external dependencies; local tests cannot guarantee their availability.
