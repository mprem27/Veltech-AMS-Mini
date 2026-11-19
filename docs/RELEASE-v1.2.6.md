# Veltech Mini AMS v1.2.6

This release fixes academic extraction against an authorized, read-only inspection of the current AMS portal. The React/Vite interface, Node Campus API, FastAPI Academic service, MongoDB-compatible storage, Android package and original logo are preserved. No production deployment, account change or database migration was performed.

- Attendance matrices no longer disappear when AMS returns no percentage summary. Explicit dated P/A/OD records remain separate from official totals. The UI calculates available-period totals only when an official summary is missing and labels the calculation; on-duty/unmarked/conflicting periods are excluded.
- A newly read matrix without totals no longer displays an older saved percentage as current. The old summary remains stored for recovery, and returns to use when AMS supplies a valid summary again.
- Checked ASP.NET result-type radio controls remain valid when the university removes their postback handler. Regular, Arrear and Revaluation history can continue across months with fresh view state.
- Current assessment semesters load first. The latest regular results/current marks are checked on each admitted refresh; older completed history retains its bounded cooldown and pagination. A single in-flight owner job, source limits, identity checks and backoff remain.
- Model-lab and ordinary lab reports use separate fields and labels, including maxima, exports and the private academic cache. Mentor name/contact IDs are supported, and changes to personal details advance the dashboard content revision.
- Fresh installations leave the optional results source disabled until an authorized administrator enables it. Existing explicit source settings are retained. AMS works independently; university credentials are never sent to the results connector.

Read AMS-COVERAGE-v1.2.6.md for the actual report comparison and remaining source limitations. Content screening and stories retain the v1.2.5 policy: complete clean post/reel checks auto-publish, flagged checks enter review, failed checks remain private, and stories publish directly. The self-hosted worker must be ready in the deployed backend; it is not started by an APK. No newly trained classifier or perfect future-portal compatibility is claimed.

Version 1.2.6 / preview code 20330 / package in.velstudents.veltechams. The included APK is test-signed. Public upgrades require the original production signing key. See UPGRADE-v1.2.6.md.
