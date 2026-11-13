# v2.2.1 code review

Reviewed the delivered v2.2.0 source and the local update. Findings below were fixed in this branch. File references are relative to the project root.

| Finding | Change | Evidence |
| --- | --- | --- |
| A primary course grade removed a secondary test or internal mark; an incomplete refresh lost previous assessment fields. | Index primary records by identified course/term; preserve complementary marks, explicit zero and distinct attempts. Track retained fields separately. Missing identities cannot suppress unrelated results. | Academic merge and partial-storage regressions |
| The Home workspace still fetched the full legacy community list at sign-in, even after adding pagination. | Remove that unused bootstrap request. Connected feed and post details request their own authorized data. | CampusContext review, frontend suite |
| Each feed request transferred every active user's ID and privacy flag into Node. | Join candidate authors by indexed ID and exclude inactive/private content before applying the page limit. Restrict author projection to social fields. | Cursor, hidden-author and private-admin fixtures |
| Fetching a later page caused older photos to appear above reels already read. | Render the server's order directly for connected accounts. Keep demo ordering separate. | Rendered Feed regression; browser kept first 12 items in position after loading 24 |
| All uploaded photos were authorized one by one; alternate ID spellings could attach one photo twice. | Normalize IDs, authorize the bounded album in one query and preserve the submitted order. | Integration tests for duplicate IDs, foreign ownership, size and order |
| Moderators could inspect only an album cover; removal omitted secondary photos from orphan bookkeeping. | Return and display the full bounded album to authorized reviewers, and mark all removed references. Reads continue to enforce active-reference checks. | Report-context, removal and access tests |
| One moderation query reused a mutable filter across different models. | Build a separate query for campus posts, legacy posts and reels. | Legacy image, text and reel integration test |
| An overview shortcut labelled “moderation inbox” opened the content listing. | Link directly to the report tab and support browser Back. | Route review and frontend build |
| Competing reviews could overwrite a previous decision. | Only pending reports can transition; conflicting reviewers receive 409. Reporter outcomes omit internal notes. | Authenticated report workflow tests |

The branch does not add a second native UI, database or media stack. Existing auth, CSRF, upload ownership, session expiry, staff permissions, cache encryption and APK identity remain required. Test databases use fictional records only.

**Remaining acceptance:** the backend query was exercised on local MongoDB. Production-size query plans and FerretDB/PostgreSQL behavior need testing with the operator's staging deployment. Browser tests cannot establish physical-phone frame timing or closed-app push delivery. Private AMS data completeness must be compared against an authorized student's actual results. Review notifications and the audit write are separate operations; database failure between them remains a delivery/reconciliation risk.
