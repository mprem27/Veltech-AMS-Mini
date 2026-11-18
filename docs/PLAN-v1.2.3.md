# v1.2.3 academic completeness and latency plan

Preserve React/Android architecture, logo, database connections, stored records, original signing configuration and mandatory primary CAPTCHA. No production deployment or database migration is part of this update. Existing MongoDB/FerretDB support remains; source traversal and persistence defects must be repaired before considering a storage change.

1. Add bounded read-only table pagination for discovered academic pages and report selectors. Reject mutations, foreign origins/identities, unsafe postbacks and oversized pages. Record incomplete traversal rather than claiming a complete refresh.
2. Validate report selections before marking them checked, recover fresh form state after failed selections and continue unfinished history inside the retained background job. Keep current attendance/internal data progressive while historical results load.
3. Fix result persistence: merge complementary assessment columns, preserve previous confirmed values on genuine conflicts, avoid metadata-only conflicts, and retain separate report/attempt identities. Reduce full-document checkpoint writes without delaying the first usable records.
4. Improve secondary results traversal, form/redirect handling and race-safe persistence; keep source identity checks, primary precedence and server affinity. Trigger a source-appropriate fallback/secondary check without replacing AMS-only records.
5. Add regression fixtures, failure/ownership tests and measurable synthetic latency/request/write-count comparisons. Run web, academic, Campus, Android and moderation checks; package v1.2.3 with a test-signed preview APK, deployment/merge instructions and explicit unverified live-account limitations.

6. Requested editor follow-up: keep the media preview in place, show filter/frame tools in a separate scroll area, and persist up to eight draggable text/emoji stickers across posts, reels and stories. Validate coordinates and text on the server; include every sticker in both moderation stages. Preserve the existing community navigation and original logo.

7. Story viewer follow-up: visible author-only Seen by shortcut, stable paginated viewer sheet, archive permissions, background/options pause and cancellation of stale viewer requests. Android renderer recovery is bounded and retains pending system-camera files.
