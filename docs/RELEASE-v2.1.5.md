# Veltech Mini AMS v2.1.5

Built from v2.1.4 (f457067) on branch `codex/v2.1.5-campus-social`. Preview versionName 2.1.5, Android code 20315. Original logo, application ID `in.velstudents.veltechams`, user data, native architecture, runtime dependency versions and production configuration are retained.

## Community

The compact header contains Feed, Search, Reels and Profile, with Create and the chat placeholder. Community notification actions and the campus top bar are hidden on these social pages. Normal academic notification access remains elsewhere. Campus, Following, Projects and Saved collections move to the owner's social profile below Posts and Reels. Photo posts and reels use profile grids; saved and campus collections retain the existing privacy-aware cursor API and pagination. Profile reels now actually open the player.

Search shows compact people rows and matches display name or username. The profile editor automatically checks username availability after a short typing pause, aborts outdated checks and rejects an occupied username. The existing normalized unique database index remains authoritative; concurrent duplicate saves return a clear 409 message.

## Reels, posts and stories

Reels fill the viewing area by default, fixing the large empty areas in older wide-video playback. Fit entire video / Fill screen is available without changing the original upload. The phone player uses a black frame, compact caption, separated menu/close actions, red hearts and save/comment/share controls. Only the current and adjacent players remain mounted. Feed preview videos mount only when sufficiently visible, pause/release when leaving, and respect autoplay and data saver. Native resume restores permitted playback.

New reel and story editors use a portrait 9:16 frame. New photo posts use a portrait 4:5 frame; square, original and landscape choices remain. These are display layouts, not forced pixel-resolution exports or transcoding. Original files, rotation and optional fitting are preserved.

The phone story studio has Camera, Gallery and Text actions, bottom tool panels and Share story. Drag the text directly to position it; font/size/colour and alignment remain in the look panel. Published playback shows a progress segment per story from that author. Hold a navigation area to pause without advancing; release restores the previous pause state. Owner controls, privacy and upload retry remain.

## Home and academic screens

Customize Home saves section visibility and order on the current device. Stories and reels can appear beside the normal academic sections. Student identity and Sync remain fixed. Optional stories and the customizer load separately from the initial Home interface.

Credit earned starts with the published AMS total when supplied. A cautious fallback sums explicit earned credits from unique available courses, labels its limited basis and refuses conflicting/missing values. Category and semester summaries are never added to the course ledger. Marks have wrapped semester controls, clearer report cards and phone-sized filters; source terms and missing marks remain explicit.

The refresh controller now recognizes successful timestamps from older status formats, promptly checks stale authorized data, bounds future clock skew and retries when a new commit is paired with an older snapshot. Android resume checks committed records without replaying source authentication. Actual source requests retain the two-minute minimum and university verification requirements. Failed reads keep earlier records with their source state; no marks or attendance are invented.

## App lifecycle and updates

The logo splash runs on a fresh document/app opening, not when returning from recent apps or changing routes. Notification deep links navigate within an existing Android document. Android process death can create a fresh document and therefore a new opening animation.

Login requires the visible acknowledgement: this application is developed by Vel Tech students and is not the official university website. The phone layout and touch targets are improved. No sign-in request is submitted without that acknowledgement. Existing university verification remains unchanged.

An accepted Android installer action closes the update dialog and defers that same release for 24 hours. Failed downloads retain retry feedback. A successfully applied web update clears its notice; asset refresh preserves private cache/session data.

## Delivery

Read `README-HOW-TO-RUN.md`, `VERIFICATION.md` and `CODE-REVIEW-v2.1.5.md`. The ZIP includes the test-signed preview APK. Deploy the matching backend for the username conflict response and retain existing private configuration, database volumes and encryption keys. A production app update requires its original signing key and an approved production configuration/version update. Nothing was deployed or published. Real private AMS comparisons, closed-app provider delivery and physical Android performance remain operator acceptance steps.
