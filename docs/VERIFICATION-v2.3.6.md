# Verification of the 2026-11-12 v2.3.6 update

- Final full frontend suite: 464 passed, 0 failed, including the year/semester selection, rendered result tables, direct Home sync, native notification account isolation and saved setting regressions.
- Production Vite/PWA build succeeded. Font assets are bundled locally.
- Exam parser checks: 15 passed, 1 skipped, plus 8 subtests passed. The skipped case is an unavailable optional source fixture. Word tables, AM/PM times, month names and UTF-16 TSV regression cases passed. Full academic-service route/database integration was not completed because a local database service is unavailable.
- Campus API boundary tests: source-login backpressure and refresh cooldown tests passed (2). The traffic-control integration file could not run its database cases because MongoDB on localhost:27017 is unavailable (7 hook/case failures).
- Android source suite: 24 passed; 3 symlink-fixture setup failures with Windows EPERM even outside the sandbox. The native source compiled successfully with JDK 21 and official Android SDK Platform 36/Build Tools 36.1.0.
- The APK identity is in.velstudents.veltechams, versionName 2.3.6, versionCode 20308. The supplied APK is a test-signed debug preview, not a production-key update. APK Signature Scheme v2 verification succeeded.
- Local browser inspection verified one sign-in form, visible username/password controls and the complete approved logo. The reference MP4 was decoded and inspected: the animation follows its cap/swoosh/calendar/text order; lights, particles and the reference background are excluded.
- The approved full logo SHA256 remains 6574f2c3970ef3487dfdc154edb14c243cac9a6a2fea590794df70150e6f8154.

Unverified: a student's live authenticated AMS session, production backend deployment, real-phone notification delivery after app closure, and an update signed with the user's retained release key. The preview is configured to use the existing HTTPS app origin; new backend features must be deployed there for connected use.


Year selection in Results and Marks preserves cumulative semester numbering: Year 1 → Semesters 1–2, Year 2 → Semesters 3–4, Year 3 → Semesters 5–6, Year 4 → Semesters 7–8. Roman source values are recognized. The results table rendering bug is fixed; course rows, reports and export selections retain their original semester.

Original supplied ZIP SHA256: c974d579dfd362d35def94c026a83f2e7b9640e73e79459d93b68629a5e5cee9.
