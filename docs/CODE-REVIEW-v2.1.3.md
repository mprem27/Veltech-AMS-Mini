# Code review — v2.1.3

Reviewed the community, media rendering/persistence, account removal, notification permission and incremental academic storage paths against delivered v2.2.1.

| Finding | Fix | Validation |
| --- | --- | --- |
| Sideways media could only be uploaded as-is and tall previews escaped a usable editor size. | Persisted quarter-turn rotation and contain/cover controls; bounded aspect frame with swapped media dimensions for quarter turns. | Rotation geometry unit test, API persistence assertion and real browser publication |
| A phone's first publishing step hid the original file input with the caption panel. | A visible media action opens the existing native/browser chooser directly from the preview. | Phone-width chooser, preview, Next and publication |
| Stories used a separate player that could ignore the new stored transform. | Use the same transform in story creation, playback and archive viewing. | Frontend regression/build review |
| A partially fetched assessment could disappear at a later checkpoint, including for a newly discovered course. | Use current persisted checkpoint values as assessment fallback while retaining pre-run conflict handling. | Existing-course and new-course checkpoint regressions; contradictory-grade regression retained |
| Account removal had only deactivation. | Separate owner-only permanent action with exact confirmation, current password, throttling, protected self/owner accounts and identity removed last. | Permission, password, target, success and retry tests using disposable users |
| An academic cleanup outage could leave a partially removed user accessible. | Disable account/revoke sessions first; keep identity/link until cleanup succeeds and support explicit retry. | Failure/retry integration regression |
| An in-flight bootstrap could insert a link after account deactivation. | Recheck active campus identity after upstream completion before writing its link. | Delayed-bootstrap regression |
| A saved “alerts on” preference did not prove Android permission was granted. | Request OS permission in the connect action and expose direct channel/settings access. | Existing native bridge tests/build; physical phone acceptance pending |

All account-deletion tests used fictional databases. The browser only opened the confirmation form; no real account was deleted. Audit and shared institutional records remain by design. Operator backups and disconnected external systems require their own retention procedures. The cleanup spans services, so it is retryable rather than an atomic distributed transaction. A disabled account remains available to an authorized owner for retry if a step fails.

Production configuration, deployment files, signing keys, package ID, logo and runtime dependency versions were retained. No native stack migration or new media runtime was introduced. Existing source-session and CAPTCHA controls remain.

The UI implements familiar feed, story, reel and networking patterns. Every commercial social and networking service is not reproduced. No real AMS account, phone FCM provider, physical device FPS/memory trace or production-scale FerretDB deployment was available for verification.
