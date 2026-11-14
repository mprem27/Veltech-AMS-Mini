# Veltech Mini AMS v2.1.3

Built from the delivered v2.2.1 source on branch codex/v2.1.3-community-studio. The 2.1.3 label follows the requested version; Android versionCode 20313 increases from 20312. The package remains in.velstudents.veltechams and the original logo is retained.

## Community and media studio

Community now has a compact social header, Feed/Reels/My network navigation, notifications/messages actions, stories, image-led posts and a professional profile/suggestions sidebar. Phone screens use an edge-to-edge feed and a two-step publishing flow. Existing following, private-profile requests, comments, saves, reporting, pagination, messages and optimistic rollback remain integrated.

The media studio supports clockwise/counterclockwise quarter-turn rotation, fit-entire-media/fill-frame, filters with intensity, text styles and placement, and original/square/portrait/landscape layouts. New posts and reel previews default to landscape. Reels still use a vertical full-screen viewer, fitting the uploaded video inside it. Rotation/fit are persisted and applied to posts, reels and story viewing, including archived stories. Uploaded originals are not recompressed or replaced. This is display editing inside this app; exporting a rendered edited video, licensed music, AI recommendations and every social and networking service are outside this release.

The preview stays bounded rather than growing to the original video height. On phones choose media on the first step, adjust it, then select Next: caption & audience. Caption and audience are on the second step. A text-only post can proceed straight to the caption step. Albums retain their order and use the same published appearance settings across their photos.

## Administration

Shared shell, navigation, tables, detail fields, page hierarchy and account actions have updated spacing and contrast. Owner administrators can open People & access > View details > Permanent account deletion. They must type the exact username and their administrator password. Owner/self accounts are protected; limited administrators cannot perform permanent deletion. Password attempts are throttled.

The operation disables the target and revokes sessions first, purges its exact bound academic workspace through the authenticated service bridge, removes owned social content/media and related links, and deletes the campus identity last. If an upstream or file cleanup fails, the identity remains disabled for an explicit retry. Shared institutional publications and audit records remain. Operator backups are outside this application's live deletion operation. A delayed academic bootstrap now checks that the account remains active before saving a link.

No actual user was removed during development. Tests used isolated fictional accounts.

## Academic data correction

Incremental result persistence now uses the current checkpoint as the fallback for assessment fields omitted from a later checkpoint. This covers newly discovered courses as well as existing ones. A test/internal/lab mark fetched earlier in the same run is retained instead of reverting to the run's original snapshot. Existing handling of contradictory source values still restores the earlier confirmed record. Retained marks are labelled; no missing mark is fabricated.

University sessions, source timestamps, semester/regulation controls and complementary primary/secondary merging remain. Live completeness for a student's private AMS pages needs comparison against that authorized account; the secondary portal cannot provide records it does not publish.

## Phone notifications

Phone delivery settings provide Allow & connect phone alerts and a direct system notification settings action. The connect action requests Android permission before registering the current device, instead of assuming the saved preference equals system permission. Existing Firebase push, session ownership and periodic inbox fallback remain.

Immediate closed-app delivery requires the operator's Firebase configuration and an enabled device registration. Battery restrictions, network, force-stop and user permissions affect delivery. Physical-phone acceptance was unavailable here; delivery on every phone is not claimed.

## Run and deliver

Use README-HOW-TO-RUN.md. The source ZIP includes a local test-signed preview APK and separate web build ZIP is supplied. The preview bundles its web UI but connects to the configured HTTPS Campus service for data. Deploy matching backend source before connected students use new features. An app update requires the original production signing key. Production environment, deployment files and production signing configuration remain unchanged; no app/site was published.
