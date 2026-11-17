# v1.1.3 implementation plan

1. **Login and college outages** — `portal-login.js`, `portal-recovery.js`, session models/middleware and the academic login route. Bound upstream waits, retain one-use university verification, and permit short-lived application access only for an active, previously verified student with a recent password verifier and fresh application challenge. Never create a university session from application verification.
2. **Cloud routing and errors** — academic client/link resolver, Campus error handling and frontend transport. Pin owner-bound AMS connections to explicitly configured academic nodes; retain single-node compatibility. Return plain connection errors and diagnostic reference IDs. Keep secrets out of logs.
3. **Student and admin interface** — login, result refresh, live sync, device settings, admin overview and community media. Remove technical source labels, use switches for binary preferences, simplify overview navigation and pause/unload inactive media.
4. **Release verification** — add outage, replay, revocation, routing and error regression tests; run frontend, Campus, academic and Android checks; build the web and test-signed Android preview. Preserve production configuration, original artwork and package ID. Package full source plus preview in a verified v1.1.3 ZIP.

No production deployment or publication is part of this build. Production origin logs and real student/device acceptance remain necessary to diagnose infrastructure-specific Cloudflare failures and upstream account variations.
