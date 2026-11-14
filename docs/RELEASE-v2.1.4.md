# Veltech Mini AMS v2.1.4

Updated from v2.1.3 on branch `codex/v2.1.4-android-social`. Android versionName is 2.1.4 and versionCode increases to 20314. The original logo, package ID `in.velstudents.veltechams`, native WebView architecture, existing academic functions and production configuration are retained.

## Phone stories

The phone editor now opens as a full-screen story studio with a portrait canvas, photo/video picker, Text, Filters & layout, Audience & link tools and a fixed Share story action. The tools open in a bottom panel; Android Back closes the tools before leaving the editor. Text, rotation, media fitting, filters and audience use the existing validated media API. Original uploads are retained.

Published and archived text stories now display their actual text even when an older record has no separate overlay field. Stories are grouped by author, opening at that author's first unread item and playing in chronological order. The full-screen viewer provides progress, previous/next tap areas, pause, close and a Story options panel for owner viewers, archive and delete controls. Photo timing begins after the image loads. Video pauses when hidden or leaving; data saver and story autoplay settings remain respected. Loading and failed-media states are visible.

Sharing a story keeps the draft and successful upload after a failed publication, prevents duplicate submissions and cancels the pending operation when leaving or changing accounts. Empty text stories open the text tool with a clear validation message. The API applies story audience filtering before its result limit, preventing inaccessible private stories from crowding out readable ones.

## Community and reels

Post cards combine a professional bordered layout with compact icon actions and red selected hearts. A photo album can contain up to ten images. The editor shows thumbnails, a cover label, move-earlier/move-later and remove controls; Add more photos appends to the existing selection. Published albums retain that order and support carousel navigation.

Reels retain the vertical full-screen viewer, bounded active/adjacent video players, muted autoplay and off-screen pause/release. The action stack, caption and selected-heart colour are refined. A follow/request action uses the existing account relationship API. Failed playback offers a retry action. Existing privacy, reporting, comments, saves and optimistic rollback remain.

Community messaging now opens an explicit Under development screen, as requested. Staff campus communications and stored messages remain available through their existing staff routes. This release implements familiar social interactions; licensed music, rendered video exports, every commercial social and networking service and a completed student chat are outside its scope.

## Install and upgrade

Read `README-HOW-TO-RUN.md`. The full source ZIP includes `android/out/veltech-ams-mini-v2.1.4-preview.apk`; a separate APK and web ZIP are also delivered. The preview bundles the web interface and uses the configured HTTPS backend. Deploy the matching Campus backend before connected students use the story API corrections. Keep existing database volumes and private encryption keys.

The APK is test-signed. An in-place update of an existing production installation requires its original private signing key. No production configuration, deployment file or signing key was changed, and nothing was deployed or published. Real AMS account comparisons, production notification delivery and physical Android performance still need operator/device acceptance. See `VERIFICATION.md` and `CODE-REVIEW-v2.1.4.md`.
