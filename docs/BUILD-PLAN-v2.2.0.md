# v2.2.0 release plan

Goal: improve student sync continuity and deployment readiness while preserving the original project layout, logo and publishing features.

1. Automatic source recovery: reuse valid AMS session; renew with the explicitly remembered encrypted password only after expiry; never solve or bypass CAPTCHA. Coordinate concurrent attempts, bind identity and stop retries after verification/password failure until manual reconnect.
2. Honest sync UX: differentiate primary refresh, secondary results, cooldown and required verification. Keep previous records and stop misleading permanent busy states.
3. Secondary progress: watch the queued job on-page, cancel on account changes, refresh when records arrive and retain saved data on failure.
4. Deployment preflight: validate existing configuration and build without exposing secrets or sending messages. Document production requirements and phone acceptance.
5. Regression validation, web/Android v2.2.0 build (versionCode 20311), original-logo verification, archive validation and delivery.

Acceptance: automated owner/CSRF/concurrency/retry tests pass; existing suites pass; preview APK builds and verifies; ZIP excludes private state. Real private university layouts, production credentials, release signing key and physical phones are not available for local acceptance.

## Added requirements implemented during the build

- Move official portals to More and expose semester/training from student and admin navigation.
- Run automatic secondary checks after completed AMS work, retain manual checks and primary-source precedence.
- Improve internal-assessment labels and linked secondary history without assuming unpublished data exists.
- Add editable draft/publish/archive semester calendars, explicit instructional breaks and individual holiday dates; apply published changes to the timetable with day-specific overrides taking priority.
- Add placement training rosters, batches, mentors, language/session metadata and dated class schedules. Match exact verified VTU IDs and return only each student's assignment.
- Add bounded variable-format PDF/CSV/XLSX/DOCX/TSV/text previews, grid-aware local OCR, repeat-header handling, retained uncertain rows and templates. References were inspected locally and private roster previews are excluded from delivery.
- Add personal deletion of completed matched exam history; preserve staff publication controls.
- Speed the original-logo splash to 3.2 seconds on white with campus symbols; add adaptive/fallback launcher icon insets and community navigation/gestures.

Implementation is complete. Automated suites, final web/APK compilation and archive checks are recorded in docs/VERIFICATION.md. Real AMS-account comparisons, production credentials/signing, Firebase/mail delivery and physical phones remain operator acceptance tasks, not locally established results.
