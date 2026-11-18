# v1.2.4 focused code review

Base: v1.2.3 source commit `75f1c1c6f798d59aa733d1dffd3ae92c6be88780`. Changes stay on the isolated `codex/v1.2.4-sync-story-settings` branch.

## Repaired defects

1. A shared academic row allowance and table scan early-return could hide another report type. Separate per-kind budgets, per-table scans and explicit truncation metadata preserve later result tables. Regression fixtures include more than 4,000 result/class records and another untouched account.
2. Student-specific TD continuation headers, span course identities and known read-only submit variants were ignored. Header continuation is accepted only with an unfinished row-span and a fully labelled resulting grid. Unsupported/write/password forms remain rejected. Explicit mark fractions are bounded and validated against maximums.
3. Per-row linear persisted-result lookups and per-module list searches grew quadratically. Indexed keys preserve identity/conflict behavior while reducing repeated work; the synthetic comparison checks identical output.
4. Stories still entered pre-review. Direct story publication now validates owned files and posting rights, persists transforms/archive fields, and does not invoke the model. Restricted media cannot be released through this path.
5. Incomplete model coverage was indistinguishable from flagged content. Only flagged results enter review; failed/incomplete checks stay private for retry. Admin action permission and the persisted server policy control bypass; client fields cannot turn checking off.
6. Removing raw-publication checks could strand event/profile media. Explicit event/profile and legacy asset paths keep their original checks. Separate raw-upload and pending-submission caps remain enforced.
7. New direct-job recovery could retry one invalid job continuously. A guarded delay and sorted queue let other saved submissions progress. Publication/scan leases, ownership, file checksums and inactive-account checks remain enforced.
8. Settings used an undefined student text token for selected controls. Root theme tokens and selected-color/wrapping rules restore contrast. Phone story tools overlay a stable preview instead of shrinking it.
9. Suggested members could include accepted/pending connections or stale relationship reads. Server exclusions, bounded candidate selection, client reconciliation and follow-triggered refills preserve optimistic rollback. Feed ranking keeps the original chronological cursor boundary.
10. First-open permission setup uses existing restricted Android bridges, explicit selection and immediate stream cleanup. A persistent per-device marker is written before OS dialogs, preventing a repeated prompt after process interruption; close/unmount guards ignore late results.

## Preservation and limits

No dependency addition, schema migration, production Docker/Compose configuration change, signing-key change, logo replacement or package change. Existing user/media records are not deleted or migrated. New optional model fields have bounded defaults.

No authenticated student source comparison, physical Android acceptance, real-model calibration or new Linux container/OCR run was available. Browser visual testing stopped when computer-use policy could not establish the active URL; no workaround or screenshot verification is claimed. Automated fixture and build results are in VERIFICATION.md. No promise of zero bugs, perfect classifiers, every-phone performance or unavailable university data is made.
