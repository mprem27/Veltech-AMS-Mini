# v1.2.7 improvement plan and implementation

The current frontend, original logo, package ID, calculations and stored records remain in place. The older supplied ZIP was inspected as a backend reference; its version is 2.2.0 and its photo helper matched the current helper. No wholesale rollback or database replacement was made.

| Priority | Work and affected files | Benefit |
| --- | --- | --- |
| 1 | Academic `report_views.py`, `report_history.py`, `academic_pages.py`, `sync_jobs.py` | Current reports first; incomplete history rotates; recent completion receipts survive a new login; a slow initial GET does not consume the selection budget. |
| 1 | Academic `profile_refresh.py`, `safe_photo.py`, `sync_service.py`; frontend `workspace-cache.js` | Save completed personal details and photos immediately, safely fetch same-origin raster images, retain a bounded complete photo in encrypted offline storage. |
| 1 | Campus `student-reentry.js`, `portal-login.js`, `permanent-account.js`, `management.js` | Verified returning students request staff approval without a generic sign-in failure or automatic restoration of deleted content. |
| 2 | `StudentReentryReview.jsx`, `Management.jsx`, `More.jsx`, `PortalLogin.jsx`, `login-error.js` | Assigned reviewers can approve requests; students see pending approval and actionable errors. Existing page layouts remain. |
| 2 | Academic `portal_login.py` | Distinguish source refusal, overload, timeout and connection failure without leaking server internals. |
| 3 | New synthetic regressions, existing full suites, Android preview build and export verification | Check multiple student identities, data retention, approval boundaries and matching deliverables. |

No paid service or new ML dependency was introduced. Academic fields are extracted from validated source labels and read-only controls. A language model must not invent missing official records or bypass university authentication. Production deployment, signing configuration and private keys were not changed.
