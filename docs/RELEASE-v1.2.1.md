# v1.2.1 changes

The existing web/React/Android architecture and logo are retained. This update addresses missing CAPTCHA rendering, incomplete assessment coverage, source term identities, reel menus, download feedback and student publishing controls.

## Included

- Same-session university text/image CAPTCHA handling, safe raster image validation, supported form field names and fixed-origin login destinations. Missing codes stop submission instead of showing an unusable empty input. Primary verification remains required; unsuccessful answers never disable it.
- Read-only traversal of actual semester option values, including distinct values sharing one readable label. More explicitly labelled test, mid-test, assignment and lab columns are retained through storage, display and export. Extra columns appear only when relevant records provide them.
- Published percentage/CGPA labels accept punctuation, and month/year report sessions sort chronologically. No arbitrary CGPA-to-percentage conversion or fabricated marks were added.
- Reel menu hit-target separation from the close button and media gesture layer. Menu sheets retain their own keyboard handling. Android playback starts with sound; web playback retains a muted fallback. Off-screen/unmounted playback is stopped, including delayed autoplay rejection.
- Measured Android update progress, slow/stalled connection feedback and bounded additional download time. APK identity, signing and SHA-256 validation remain mandatory.
- Private student post/reel review before publishing, review history/status, approval/rejection notification, permission checks, global/per-student publishing switches, configurable 90-second default video cap and server-side duration validation.

## Limits and deployment

Full real-account AMS completeness and physical-phone performance remain acceptance checks. A portal outage cannot yield fresh university records. The secondary results source does not replace AMS-only reports. Automated media classification is not configured; manual pre-publication review is the default. Install ffprobe on each Campus upload host before enabling video uploads. Staff publishing remains governed by existing role permissions.

No production website, APK or infrastructure configuration was published. The APK is test-signed. See [the upgrade/run guide](UPGRADE-v1.2.1.md) and the current [verification record](VERIFICATION.md).
