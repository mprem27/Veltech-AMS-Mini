# Veltech Mini AMS v1.2.4

This update preserves the original logo, React/Android architecture, package ID, database and production configuration.

## Academic data

- Separate attendance, class-record and result budgets prevent one large report from hiding another. Bounded retention is now 4,000 attendance summaries, 12,000 class records and 8,000 result rows per student.
- Read supported grouped TD assessment headers, labelled attendance tables using span identities, and known read-only report forms with case/button variants. Accept explicit marks such as `0 / 30` and `8 out of 10`, retaining their maximum and zero values.
- Continue to identify semester, selector, source report and examination attempt separately. Partial source failures retain confirmed values; reaching a row/page/time limit is reported as incomplete.
- Index checkpoint lookups and module-row deduplication to reduce repeated work. Existing primary paging, secondary published-result handling, source ownership and background continuation remain in place.

Primary AMS CAPTCHA and real university sessions remain required. The results portal supplements published results; it cannot supply AMS-only attendance, timetable or internal marks. A university outage/unknown layout cannot be repaired by inventing records or training a model. Actual authenticated source comparisons remain a staging requirement.

## Stories, posts and reels

- Stories publish directly after file, ownership, duration and posting-permission validation. They do not enter model/admin pre-review. Existing author-only Seen by lists, archive and viewers remain available.
- Posts/reels are checked as a complete publication, including album media, caption and text layers. Fully checked clean content publishes automatically; flagged content stays private for review. A failed/incomplete check is private and retryable, separate from the flagged review queue.
- An audited admin-only screening switch is under Moderation -> Local content screening. Turning it off permits new posts/reels without screening and releases eligible unscanned saved jobs. Previously flagged jobs remain held; restricted child-safety media stays quarantined. Disabling screening does not disable posting restrictions or reporting/removal.
- Profile/event and older-client uploads keep separate asset checks. Raw new post/reel/story uploads stay private until publication; duplicate asset-plus-publication scans are avoided.
- Authors and authorized moderators can retry failed checks after service configuration is restored. Broken direct-publish jobs back off so they cannot monopolize the queue.

The existing optional automatic-rejection setting still applies if an admin enables it. The existing pinned model pipeline is reused; no new neural model or classifier accuracy guarantee is claimed. See MODERATION-v1.2.2.md for private worker setup. Model weights are not bundled.

## Phone and web interaction

- Shared media pan/zoom is persisted on posts, reels and stories, including archived stories. Pinch and drag the media; pinch/drag individual text or emoji layers. Keyboard and slider alternatives are available. Preview play/mute controls remain accessible over the gesture layer.
- Phone story tools open in a bottom tray over a stable preview. Original media downloads do not bake in overlays/transforms; appearance metadata renders inside the app.
- Settings selected choices have explicit light/dark contrast, a restored student text token and narrow-screen wrapping.
- Native first-open setup offers notifications, camera and microphone, plus optional location. Only selected permissions are requested through Android after a user action. Camera/mic streams stop immediately after setup; setup does not save location. Denial/Not now does not prevent login. The device marker prevents repeated setup on Recents/camera return; existing settings can request access later.
- Member suggestions exclude self, following and pending relationships, use bounded sampling/ranking, and refresh after follow. Failed follows roll back. Personalized page ordering retains chronological cursor boundaries to avoid missing/duplicate feed items.

## Delivery

Complete source, built web assets and a matching test-signed APK are included. Version 1.2.4, Android code 20328, package in.velstudents.veltechams. Use the original private production key for any public update. No deployment, Git push, production signing or database migration was performed. Follow UPGRADE-v1.2.4.md and VERIFICATION.md.
