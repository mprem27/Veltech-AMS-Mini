# v2.1.3 development plan

Base: delivered v2.2.1, branch codex/v2.1.3-community-studio. Version label 2.1.3 follows the user's request; Android code increases to 20313 so installation order remains valid.

1. Community: replace the large portal header and scattered tabs with a compact social header, stories strip, feed/following/saved navigation, image-led cards, reel discovery and a professional network sidebar. Keep pagination, privacy and optimistic rollback.
2. Media studio: staged media/details creation, bounded preview, clockwise/counterclockwise rotation, contain/fill and horizontal default display. Persist rotation/fit across posts, reels and stories; preserve originals and existing defaults on historical content.
3. Admin: improve the entire shell, navigation grouping, page hierarchy and account detail actions. Add owner-only permanent account removal with password reauthentication and typed target confirmation; protect owner/self accounts, revoke sessions, remove owned content/media and sensitive links. Test with disposable fixtures only.
4. Academic records: review incremental storage and term/result matching. Fix observed loss of provisional assessment fields between checkpoints and test conflicting-source behavior. Keep visible source timestamps, retained-value provenance and official session/CAPTCHA requirements.
5. Notifications: inspect native permission, provider registration and background behavior. Surface permission and delivery configuration clearly; preserve device controls and avoid promising delivery on untested phones.
6. Review, tests, web/Android build, browser checks and source/APK ZIP packaging. No production configuration or signing changes and no publication.
