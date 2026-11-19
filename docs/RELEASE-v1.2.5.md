# Veltech Mini AMS v1.2.5

This release fixes saved content-check recovery, adds authenticated moderation diagnostics, improves story creation/viewing and attendance-layout support, and prepares an opt-in AWS/Azure rollout. The original logo, Android package, data and existing production configuration are preserved.

## Publishing and models

- A post saved while checking is unconfigured/transiently unavailable can be picked up automatically after authenticated worker readiness returns. Flagged/restricted jobs are not automatically approved. Cold-start checks wait without consuming job attempts.
- The private worker starts its model loader in the background and retries failed initialization. Admin diagnostics distinguish missing Campus configuration, service-key mismatch, old worker protocol, unreachable service, missing models, invalid model receipt, decoder/OCR dependencies and media-directory problems. Student responses do not expose secrets or code details.
- Automatic publication failures stay private and separate from the flagged review queue. Media quarantine is checked again before an automatic publication, including a quarantine applied during inference.
- Stories still publish directly without model/admin pre-review; posting restrictions, file validation and known quarantine remain active. Clean complete post/reel checks publish automatically; flagged results enter review according to the saved administrator policy.
- Existing pinned text/image/violence/ASR models are reused. Screening normalizes compatibility characters and invisible format characters, validates model labels, and avoids treating short English text with Latin accents as an unsupported script. Tamil/Hindi/code-mixed quality is not invented or guaranteed.
- The existing full-pipeline calibration evaluator is retained. An additional evaluate_scores tool audits explicitly labelled categories without treating unknown labels as negatives. No new model was trained and no perfect accuracy claim is made.

The screenshot's unavailable-checker case still needs the worker enabled in your real AWS Compose deployment. An APK alone cannot supply server dependencies or model weights. Start with MODERATION-RECOVERY-v1.2.5.md.

## Stories and academics

- Your story opens the published story; a separate plus action adds another. Own stories appear once in the rail. Existing viewer progress, navigation, sharing, archive and author-only Seen by remain.
- Tap the empty canvas to choose Camera, Phone gallery or Text story. Tap media to open and position text; tapping a text layer opens editing. Drag/pinch gestures do not accidentally open typing. Filters, zoom, text/emoji dragging and source capture recovery are retained.
- Attendance accepts explicit plain/delimited course identities, TD hour headers and classless labelled period cells. Contradictory source counts/status classes are still rejected; no daily values are inferred from a summary.

## AWS and Microsoft Azure

- New university CAPTCHA challenges can fail over among configured Academic nodes, with bounded waiting. CAPTCHA answers, login completion, authenticated reads and refreshes remain pinned and are never replayed on another cloud.
- An opt-in generator creates a validated free-software HAProxy load-balancer plan. It checks distinct HTTPS origins and operator confirmation of shared database/secrets/media/Academic routing. Health-based weights, affinity and failure behavior are covered by planning/routing tests; no live cloud failover is claimed.
- Azure is not created yet. AWS/Cloudflare production routing has not changed. Shared data/storage, certificates and an available entry point are needed before activation. HAProxy is free software; hosting still costs. Cloudflare Load Balancing is an optional paid add-on and has not been enabled.

Use deploy/multicloud/README.md and UPGRADE-v1.2.5.md. Version 1.2.5 / Android code20329 / package in.velstudents.veltechams. The included APK is a local test-signed preview; use the original production key for a public update.

The selected v1.2.5 path uses free/open-source software and generates no paid Cloudflare Load Balancing plan. Hosting/media usage can still have costs; see FREE-SELF-HOSTING-v1.2.5.md.
