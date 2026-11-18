# Veltech Mini AMS v1.2.2

This release keeps the existing architecture, university CAPTCHA/session requirements, original logo, Android package ID and data. Visual changes are confined to notification settings, working social action/confirmation sheets and moderation controls.

- Reel three-dot menus open above the fullscreen viewer. Post/reel deletion opens a confirmation popup; cancellation performs no deletion and repeated taps cannot submit twice.
- Notification settings group delivery, eight original alert tones, volume and quiet time. Matching WAV resources and separate Android notification channels support the same tone choices on the phone. Android may override channel sounds and background volume. Existing push setup and periodic inbox polling remain in place.
- Academic pages omit the requested Sync details disclosure while preserving the last source/update timestamp. Academic retrieval and primary CAPTCHA verification are unchanged.
- New private CPU moderation service checks captions, overlays, hashtags, comments, every uploaded carousel image, story media, sampled reel/video frames, OCR text and transcribed audio. Clean complete checks publish automatically. Flagged, unsupported, failed or incomplete checks stay private for authorized review. No paid moderation API is required.
- Durable MongoDB jobs use atomic claims, bounded retries, exact model revisions, checksum-checked files, staff-only findings/timestamps, configurable thresholds, owner appeals and audit entries. New comments and edits are checked too; approved text remains visible while an edit is checked.
- Child-safety signals/reports have a separate restricted staff permission. A child-safety report quarantines the target and its media; ordinary moderators cannot open the case. These generic models do not identify CSAM or establish legality.

Model weights are downloaded once during the opt-in setup and are not bundled in this ZIP. Hosting and hardware still have costs. Read [the moderation guide](MODERATION-v1.2.2.md), [merge/run guide](UPGRADE-v1.2.2.md), [review](CODE-REVIEW-v1.2.2.md) and [verification](VERIFICATION.md) before release.

The included APK is a test-signed preview, version 1.2.2 / code 20326. Updating an existing production installation requires the original private signing key. No production signing configuration was replaced and nothing was deployed or published.

Account deletion hotfix: direct AMS ownership and saved-server routing are corrected. Deploy BOTH backends; the existing APK is unchanged. See [the hotfix guide](ACCOUNT-DELETION-FIX-v1.2.2.md).
