# Verification — v1.1.1

Checked on 16 November 2026 using fictional accounts and isolated local MongoDB test databases. No production database, signing key or deployment was modified.

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| React/frontend | 530 | 0 | 0 |
| Campus API | 479 | 0 | 0 |
| Academic FastAPI | 262 | 0 | 1 |
| Android helpers/JVM policies | 27 | 0 | 0 |

**1,298 cases and ten academic subtests passed.** One academic case was skipped; the academic run reported ten warnings. Early sandbox-restricted database and symlink runs were stopped/repeated with local test permissions. Old tests expecting the removed local student-login shortcut were updated to the required fresh AMS policy; post-login secondary/push fixtures now create an authenticated test session. The recorded final runs passed with no failing cases. React renderer deprecation and Android tool/native-symbol warnings remain tooling limitations.

## Build and integrity

- Production Vite/PWA build completed. Every one of the **182 web files** matches its APK asset byte-for-byte.
- Native Gradle debug compilation completed and apksigner verified the APK's v2 signature.
- APK package `in.velstudents.veltechams`, version `1.1.1`, code `20321`, minimum Android API 24, target 36.
- APK: `14,022,763` bytes; SHA-256 `c95c990ef6b35b9d7d05448ce3a240e7cec6e15864ec19cef62095f60378a794`.
- Original supplied logo and app logo have identical SHA-256: `6574f2c3970ef3487dfdc154edb14c243cac9a6a2fea590794df70150e6f8154`.
- Production Android configuration, Compose, Docker and deployment workflows match the baseline. No original signing material is included.
- npm runtime advisory checks reported zero known vulnerabilities for both packages at check time. Dependency versions were not changed to obtain this result.

## Measured behavior

The same React fixture rendered six visible reel grid thumbnails with data saver off against baseline `3423ade` and this release. The previous grid allocated **6 video elements**; this release allocates **0**, using thumbnails until opening the viewer. The existing 100-reel viewer test retains 100 scroll slots but mounts at most **3 players**. An enabled feed preview mounts when visible and releases its video after leaving the viewport.

The encrypted draft regression uses a 1 MiB camera image across three caption/layout saves: media bytes are read **once**, while the newest text is recovered correctly. Camera tests verify late permission cleanup, Photo/Video microphone selection, background track release and explicit resumption. These are allocation/lifecycle tests, not physical decoder, memory-profiler or FPS measurements. See [performance evidence](evidence/v1.1.1/performance.json) and [machine-readable verification](evidence/v1.1.1/verification.json).

## Acceptance still required

Browser interaction testing was stopped by Computer Use because it could not reliably verify the current browser URL. No substitute browser automation or unverified screenshots are presented as evidence. A physical phone/emulator was not available for acceptance. Test the updated layouts, camera return, recent-app restoration, Android back/keyboard, permissions and notification sounds on real supported phones.

Live AMS/CAPTCHA, per-student completeness, secondary source login, Firebase/VAPID delivery and production infrastructure were not exercised with real credentials/providers. Deploy the matching backend/web source, restore private settings, build with the original release key and complete a student pilot before publication. This is a tested preview, not a guarantee of zero defects or immunity to attack.
