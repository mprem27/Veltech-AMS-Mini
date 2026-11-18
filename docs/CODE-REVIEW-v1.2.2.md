# v1.2.2 code review

Reviewed the changed React controls, Android notification bridge/channels, Campus moderation paths, private Python worker, storage access checks and opt-in deployment configuration. This is a focused source and regression review, not a penetration test or a guarantee of zero defects.

## Findings fixed

1. Reel action sheets were below the fullscreen viewer (1200 versus 1500). The scoped action layer is now 2000 and old floating menu positioning is removed inside the sheet. Dialog keyboard/back/focus behaviour is reused. Post/reel Delete first opens confirmation; a synchronous lock rejects duplicate submit taps.
2. Every new community publication, comment and story follows a server-owned decision; a client cannot supply an approval verdict. Pending assets cannot leak through a public profile/story/post reference. The test-only approval hook is a server constructor option, not an HTTP field.
3. Missing/incomplete model output, mismatched pinned revisions, decoder errors, unsupported language and retry exhaustion fail closed. Worker results are fenced to their inference claim, and publication claims are atomic. Persisted completed scans resume after restart; active publications are never stolen by a timeout.
4. File size, ownership, immutable digest and current posting permissions are rechecked around scanning/publication. Decoder subprocess output and time are bounded during execution; inputs are local random-key files, not user-supplied paths/URLs. Temporary assets are isolated and cleaned per job.
5. Upload state is marked pending BEFORE a job is queued, preventing a fast approval from being overwritten by a later pending save. Owner withdrawal and archived stories prevent recovery from recreating deleted/expired content. Applied publication markers protect idempotent recovery.
6. Staff-only findings are absent from owner endpoints. Rejected owners can appeal; review reasons and decisions are audited. Ordinary moderation permission does not grant specialist child-safety access; restricted media is denied before other staff/reference access checks.
7. Comments retain approved text while edits are checked. Queued comments do not claim they are posted; account-scoped polling refreshes the actual server conversation, and late responses cannot update a switched account.
8. A real audio decode test exposed PyAV 19 incompatibility with the released faster-whisper version. The compatible decoder is pinned to 18.1.0 and a real PCM decoding regression test covers it. No network ASR provider is used.
9. Existing production Compose/Docker/signing configuration is retained. New files provide opt-in integration. The Campus service can remain available while models initialize or fail; social jobs remain private. No worker port is published.
10. Notification settings expose eight original tones with corresponding Android resources/channels. Existing permission, quiet-hour, active-account and generic notification privacy boundaries remain. Selecting an Android channel sound does not override OS volume or force-stop restrictions.

## Practical limits

- The local models are triage tools. No representative real-campus accuracy dataset was provided; English toxicity and binary NSFW screening do not establish multilingual, violence or child-safety accuracy. Sampling can miss brief video content. Review and evaluation instructions are supplied.
- OCR is tested through controlled fixtures and failure paths on this host; a real Tesseract installation and its language packs were unavailable here. The Dockerfile supplies them and startup checks them, but the Linux container engine was unavailable, so the image/complete container pipeline needs staging validation.
- Browser visual automation was blocked because the helper could not confidently determine the current URL. Interaction/render tests pass; no new visual screenshot verification is claimed. Physical-phone sound, camera/Recents, battery and closed-app push behaviour require device checks.
- Live AMS/CAPTCHA authentication and production notification/cloud delivery were not exercised using student credentials. Existing academic flows are covered by the regression suite and preserved.
- A crash during an already claimed publication requires drained-worker operator recovery as documented. Do not reset live claims. Original uploads and moderation/audit metadata follow the operator's retention process; this release does not silently delete them.

See VERIFICATION.md for exact test counts, model smoke observations and APK identity evidence. Nothing was deployed, pushed or published.

Account deletion follow-up: reviewed direct AMS versus bridge ownership, exact verified-ID/principal proof, explicit foreign-owner rejection, saved-node routing, disabled-account retry, post-await ownership checks and moderation-owner cleanup. Regression evidence and deployment order are in ACCOUNT-DELETION-FIX-v1.2.2.md.
