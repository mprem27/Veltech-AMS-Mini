# Release 2.3.6

Source: the supplied v2.3.5 ZIP. Existing application layout, package ID and logo image bytes are retained. Android version code: 20308.

- One sign-in form with official AMS CAPTCHA when required.
- Home sync requests AMS directly and opens reconnection on the same page when needed. Active sync progress polls every second; fresh AMS requests retain a two-minute minimum with backoff.
- Calendar emblem restored in the splash. All layers use the original shared canvas; the complete attached logo is shown at the end. Black background, no lights, glow or particles. Cap, swooshes, calendar, title and footer follow the reference order.
- Bundled Manrope font throughout the web app and APK.
- Every active administrator role can create its own posts and reels. Existing student/faculty publishing and role-scoped administrative controls remain available. Removed the duplicated reel navigation item.
- Draft-safe exam imports support text PDF, XLSX, DOCX, CSV, TSV and delimited text; expanded subject headers, month names, AM/PM times and UTF-16 exports. Failed/empty extraction preserves the draft. Scans require OCR before import.
- Android periodic background inbox checks reuse the app's HttpOnly session cookie through Android CookieManager. No AMS passwords or copied session cookies are persisted by the worker. Responses are restricted to the configured origin; the session account is verified before showing generic notifications. Jobs stop on explicit opt-out/sign-out and do not perform background AMS scraping.
- Sound choices/volume, quiet hours, Android channel sound settings, haptics, data-saving autoplay/preload and story visibility now persist and take effect.
- Connection restoration errors expose retry and sign-in on mobile.

## Delivery and limits

The included preview APK is test-signed and signature-verified. In-place updates to the existing distributed app require the original release key. Android background checks have a 15-minute minimum and are subject to battery restrictions; force-stopping suspends them. Instant push is a separate provider integration. Browser background delivery needs VAPID configuration. Physical-phone behavior and a student's live AMS sign-in have not been verified with private credentials.

See README-HOW-TO-RUN.md for setup, APK installation and rebuild instructions, supported import formats, and deployment requirements.


Year selection in Results and Marks preserves cumulative semester numbering: Year 1 → Semesters 1–2, Year 2 → Semesters 3–4, Year 3 → Semesters 5–6, Year 4 → Semesters 7–8. Roman source values are recognized. The results table rendering bug is fixed; course rows, reports and export selections retain their original semester.
