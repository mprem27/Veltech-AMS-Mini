# v1.2.7 — missing-report recovery and verified re-entry

## Academic fetching

- Current/latest reports are checked before historic selections. Empty or failed historic choices rotate so other semesters can be read on later passes.
- Validated historic report completion receipts are bound to the student in MongoDB and expire after five minutes. A reconnect can resume missing history rather than repeat every completed report. The current report is still checked afresh on each admitted sync.
- Report selection gets its time budget after the initial page arrives. Bounded follow-up passes continue when different reports make progress, even if the remaining count has not changed.
- Available attendance, marks, internal/lab marks, final grades, credits, timetable and profile extraction from previous releases remains. New data merges into the same student's saved records; a missing section does not erase unrelated history or calculations.
- Completed optional profile/photo enrichment is persisted immediately. Same-origin image redirects, raster validation, size bounds and short owner-session caching improve photo reliability. A bounded complete raster photo now survives the encrypted student cache.

## Returning students

Deactivating or permanently deleting a university-verified student records an opaque approval marker. A fresh AMS login and CAPTCHA can submit a new access request repeatedly. No application session is issued before approval. An administrator with account-update permission, or a faculty reviewer explicitly assigned by an administrator for the same department, may approve or decline it. Deactivated accounts retain their workspace; permanently deleted accounts receive a fresh account after approval and do not recover deleted posts or data. A failed permanent academic cleanup stays blocked for an administrator to retry.

Open **Admin → People & access → Student access requests**. Assigned faculty can open **More → Student access requests**. Grant the review checkbox when editing a faculty account. Existing explicit administrator activation also approves retained deactivated accounts.

## Connection failures and unchanged boundaries

The login UI now distinguishes college connection refusal, overload, timeout and an unavailable challenge. It never skips the official CAPTCHA. Only actual challenge errors trigger CAPTCHA renewal; ownership or approval conflicts keep their own explanation. Transient service errors retain the password only in the current form's memory.

No production config, signing key, deployment, database migration or original logo was changed. Self-hosted moderation from earlier releases is retained; its separate Compose worker and model preparation are still required. This release does not train a new content or academic model.

## Verification limits

The local live backend received **HTTP 403, page title “Open in a browser”**, on the official AMS login URL before credentials were transmitted. Therefore a complete fresh live app sign-in/fetch comparison could not be completed on this connection. Browser inspection confirmed the attendance page's 384 explicit period marks before its university session expired. Regression tests and the private saved samples validate parsing and isolation; they do not prove complete extraction for every college student or a future portal layout.

New source records cannot be fetched during a college outage or source access refusal. Saved authorized records remain available. Source throttling remains a two-minute minimum; one-second UI progress is not one full university scrape per second. The optional secondary connector runs only when an administrator configures and enables a supported source.
