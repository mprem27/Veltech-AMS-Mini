# v1.3.12 recovery build — 19 November 2026

This update is based on GitHub main commit `98f6042bd5e510c9cdd85669aed1bbe4f9972ef9`. It retains the current project structure, academic extraction, community features, original logo, production configuration and signing compatibility. The web/UI version is aligned with the existing package version **1.3.12**. The matching test-signed preview APK uses code **20334**; the production configuration remains unchanged.

## What changed

- Corrected saved-account recovery when the college refuses the backend connection and supplies Retry-After. The old condition excluded every response with that header, which prevented the existing recovery mechanism from starting.
- Recovery still requires an active, previously university-verified student account, a matching password verifier less than seven days old, and a fresh browser-bound single-use app access code. Its application session remains bounded to twelve hours. Disabled accounts, stale verifiers, wrong passwords and new/unverified identities cannot gain access through this path. Returning-student approval protections remain.
- The recovery code is explicitly labelled **App access code**. The UI states that it opens the previously verified application workspace and does not authenticate to AMS or fetch new university records. Normal university login keeps its official CAPTCHA.
- An explicit source refusal pauses automatic remembered-credential/source requests for that linked owner. Other campus functions and status reads remain available. A successful manual university reconnection clears the stored pause; repeatedly clicking sync does not hammer the college login.
- Login and detailed sync screens can open the fixed official AMS login URL in a browser. No credentials, cookies or session tokens are appended to that link. Opening official AMS does not transfer its browser session into this project.
- Saved records keep their successful sync timestamps. Restricted-source responses display an error/state rather than a successful sync message. Existing approved secondary-source behavior is retained.
- Fixed packaging of a checkout that already contains an older DELIVERY-MANIFEST.json: the old receipt is excluded and exactly one fresh manifest is generated. Database dumps, private config, dependencies and signing keys remain excluded.

## No college API key is required by the existing adapter

Your project already uses ordinary student credentials, the source cookie jar and human-completed university CAPTCHA for an accepted AMS connection. The older supplied ZIP (package version 2.2.0) uses the same general HTTPX backend approach. It does not contain a college-issued API key that can resolve a source refusal.

**CAMPUS_SERVICE_KEY and CAMPUS_LINK_KEY are still required.** They protect your own services and encrypted account links. They are not college API keys and must not be removed or exposed in the frontend.

The Home of Veltech developer describes device-local HTTPS access and encrypted local storage in its privacy policy. Its public documentation does not publish its exact request implementation or establish a way around AMS's current source restriction. This build does not copy private endpoints or bypass that restriction.

## Material limitation

The last inspected unauthenticated official login response returned HTTP 403, with a browser-only page explicitly refusing other mobile apps. No college password or CAPTCHA answer was sent in that check. **Fresh automatic AMS fetching is not repaired by this recovery build while that refusal remains.** The update keeps eligible application accounts and saved academic data usable; it does not fabricate a successful university login, a college API key or current academic records. A first-ever student sign-in still requires an accepted university connection and official CAPTCHA, or a separately approved application onboarding process.

No production deployment, GitHub push, signing-key change, database migration or publication was performed. Physical Android devices, live AMS data transfer and production notification delivery have not been verified in this build.
