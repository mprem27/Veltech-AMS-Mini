# v1.2.2 account deletion hotfix

## Why the error occurred

The primary AMS login creates an academic student with a verified portal principal and records the exact academic object ID in the Campus account/link. The older campus bridge instead stores `campusUserId` in the academic document. Permanent deletion previously accepted only that older ownership form, so a correctly linked direct AMS account could fail with “Academic workspace ownership does not match.”

The deletion caller also omitted the link's saved academic node. With multiple academic servers, cleanup could contact the default server rather than the one that owns this connection.

## What changed

- Campus forwards the saved source node and sends the persisted verified portal principal ONLY when the account's verified academic ID exactly matches its link. Browser request fields and email matches cannot supply this proof.
- The academic service accepts either the existing exact Campus owner binding or an otherwise unbound student document with the same verified portal principal and its own recorded verification timestamp. A different explicit Campus owner is always rejected, even if a principal matches.
- Ownership is checked before disabling the academic record and again after source sync cancellation. A simultaneous legacy migration cannot claim an account after it is disabled. Changed ownership stops cleanup. The Campus caller also requires an explicit deletion acknowledgement.
- An account disabled by an earlier failed attempt can be retried without asking the student to log in. Campus identity/content remain until academic cleanup succeeds.
- Pending moderation submissions/restrictions for the deleted owner are removed with the other owned Campus data. Other accounts and institutional audit history remain protected.

No UI, logo, CAPTCHA requirement, production configuration, keys or APK bytes changed. This is a backend correction to v1.2.2; no new phone installation is required.

## Apply to your deployed project

Use the corrected full v1.2.2 ZIP and the existing merge guide. The runtime files needed for this hotfix are:

1. `services/academic/app/routes/campus_bridge.py`
2. `services/academic/app/services/campus_bridge.py`
3. `services/campus/campus/services/permanent-account.js`

Regression tests are updated in `services/academic/tests/test_campus_bridge.py` and `services/campus/campus/tests/permanent-account-v213.test.js`. The corrected full ZIP includes all earlier v1.2.2 changes too.

Review/merge the three runtime files into the original Git checkout, commit and deploy BOTH backend services. Deploy the academic service first, then Campus. Preserve your existing database URI, keys, academic server list, shared media and model volumes. Use the same Compose files/environment you already deploy; if local moderation is enabled, retain its overlay. A frontend-only deployment or installing the APK cannot fix this server-side error. No database ownership edits or destructive migrations are needed for a correctly verified direct AMS account.

After both services are updated, sign in as the owner administrator, open People & access -> View details -> Permanent account deletion and retry using the exact username and YOUR administrator password. The student does not need to sign in again. A genuine conflicting/unverified link will still be blocked; investigate and repair it through verified account linking rather than replacing owner IDs or deleting records manually.

The failed deletion flow disables the Campus account and revokes its sessions before attempting academic cleanup. If the user needs access instead of deletion, an authorized administrator can reactivate the account through the existing controls.

## Validation

Focused tests exercise direct AMS deletion, disabled-account retry, saved-node routing, forged browser proof, mismatched academic IDs, missing cleanup acknowledgement, foreign-owner protection, unverified identities and ownership changes during cancellation. Full backend suite results are recorded in VERIFICATION.md and evidence/v1.2.2/account-deletion-fix/. No production account was deleted or production database inspected during this fix.
