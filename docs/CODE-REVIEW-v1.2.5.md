# v1.2.5 focused review

Base: v1.2.4 commit 7742f2af901ae371ae09d81de523fe16e86ec7e3, isolated branch codex/v1.2.5-publishing-recovery-story.

Reviewed source ownership, job state/lease transitions, worker authentication/readiness, strict model reports, raw media access, source form/attendance boundaries, gesture cancellation, editor account changes and cross-cloud replay boundaries.

Repaired: missing-configuration/transient failed checks were never picked up automatically; initialization blocked readiness and never retried; public health could not prove a service-key match; cold starts spent scan attempts; clean publication failures could be mislabeled as flagged review; media quarantine needed a fresh guard before automatic publication. Recovery only accepts eligible private service-failed jobs, preserves leases/ownership/quarantine, and never approves a flagged result without the configured policy/reviewer.

Story taps are separate from dragging/pinching/cancellation. The rail opens the student's published story with a separate add action and no duplicated own entry. Existing full-pipeline evaluation is preserved; score auditing is additive and treats missing labels as unknown. Model-label validation and Unicode normalization are tested without claiming newly trained or perfectly calibrated models.

Explicitly labelled attendance variants can omit old CSS classes; contradictory counts/status classes and unknown identities still fail closed. Source/student/session boundaries remain intact. New university challenges alone can try another configured node. CAPTCHA completion, credential submission for an existing challenge, authenticated reads, refreshes and other writes remain pinned and are not replayed across clouds.

The opt-in traffic-plan generator rejects unsafe/looping origins and requires shared-state confirmation. It creates TLS-verified, health-aware weighted edge plans; it performs no provisioning, API token handling, billing or DNS changes. Existing production Docker/Compose/signing configuration is unchanged. An uncreated Azure origin and missing shared media/DB infrastructure cannot provide live failover merely by copying code.

Remaining validation: real authorized AMS accounts/layouts, real-model calibration, physical Android camera/keyboard/permissions/notifications, new visual screenshots, Linux container readiness/mounts and an actual AWS/Azure failure drill. No deployment, Git push or production signing occurred. See VERIFICATION.md and the recovery/cloud guides.

The selected v1.2.5 path uses free/open-source software and generates no paid Cloudflare Load Balancing plan. Hosting/media usage can still have costs; see FREE-SELF-HOSTING-v1.2.5.md.
