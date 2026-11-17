# v1.3.4 review

Reviewed the changed frontend and release files against v1.1.3 on `codex/v1.3.4-community-layout`.

1. Legacy Community styles placed social navigation at the bottom and hid campus navigation. Removed the hiding/fixed rules, put social views in header flow and added a shared campus-tab resolver for related routes. Existing cross-stylesheet tests verify the navigation stays in flow at five phone widths.
2. Inline reels used overlay captions and a different card hierarchy from photos. Added a profile/options header, portrait frame and separate actions/caption. Creator media options, reporting, permissions and optimistic reaction handling remain in the existing components.
3. Inline comment buttons only opened a video. They now request the comment panel through the existing viewer API; media-opening actions remain separate. React tests exercise the callbacks and card structure.
4. The standalone reel page used a modal portal that made the whole app inert. Added an embedded region mode for this page, preserving campus navigation and normal focus order. Global modal Tab handling is disabled in embedded mode and covered by the regression. Fullscreen modal behaviour remains the default elsewhere. Regression tests verify that embedded mode does not lock the document/root and still allocates no more than three players.
5. Login contained explanatory university-step/outage surfaces and always offered APK installation. Removed presentation text while preserving the exact authentication request/response contract, CAPTCHA retry, stored-password boundaries and acknowledgement gate. Native and standalone installations hide the install link.
6. An unknown installed version could previously produce an automatic update notice. Prompts now require a confirmed older same-package version; update checks can run before login without inventing an installation/version claim. Dismissal uses a package-installation key across login and account changes. Existing cooldown and concurrent foreground-check tests remain active.
7. Home reel thumbnails used an unrelated fallback photo. Missing posters now use an explicit media placeholder.

No dependency or application architecture migration was added. Backend source, production deployment configuration, native security/bridge implementation, original logo and signing configuration remain unchanged from v1.1.3. Current checks are in `VERIFICATION.md`. No claim of pixel-identical third-party UI, zero possible defects, live college acceptance or physical-phone performance certification is made.
