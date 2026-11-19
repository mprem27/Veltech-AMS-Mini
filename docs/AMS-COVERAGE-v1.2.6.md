# AMS report audit - 19 November 2026

The user explicitly authorized inspection of the already open student account. Only existing reports and read-only selectors were used. No university records, enrollment, feedback, profile, password or payment was changed. Private saved HTML remains outside the repository and ZIP; fixtures use fictional identities and records. The supplied password was not placed in source or packaging.

These counts describe the saved report selections from one authorized account, not every student's complete history or a guarantee about unpublished records.

| Report | Comparison and outcome |
|---|---|
| Personal details | Existing reader found 20 populated keys; the mentor-contact fix raises this to 21. Includes student/roll identity, name, degree, branch, semester, gender, birth date, family names, contact, nationality/community/religion, academic credit-bank ID, registration status and photo link where supplied. Timetable supplies batch and regulation separately. |
| Attendance | University matrix contains 384 explicit period marks for five course codes. Before: 0 parsed records. After: all 384, with no invented official summary. AMS explicitly reports no percentage records. |
| Registered courses | All five rows from the inspected registration table parse. |
| Timetable | 22 period entries parse. Profile supplies eight named fields. |
| Tests/assignments/model lab | Seven assessment rows from the inspected current semester parse; the model-lab rows now have their own type/field. Seven unique term options remain after deduplication. |
| Internal marks | All six rows in the inspected winter semester's two tables parse. Seven unique term choices are available. |
| Final results | All 11 rows in the inspected Regular selection parse. Six month/year options times three result types give 18 possible report selections. Before the checked-radio fix only 12 were recognized after Regular was selected. Fictional end-to-end form tests confirm continuing through all modes/months with fresh ASP.NET state. |
| Credits | All 71 rows parse: 62 course-ledger records and nine category records. No ledger/category double counting is introduced. |
| Fees | The live Payment.aspx page exposes payment-entry fields and Pay Now, without a fee-statement/receipt table. No payment is submitted or history invented. |
| Course materials | The live portal requires degree, branch, category and course selectors before Get Material. The initial view contains no document rows. Degree and branch options were inspected; automatic traversal of this cascading materials form is not implemented in this release. Supported explicit document tables/downloads remain available when returned by the source. |
| Examination schedules | No separate university examination-schedule report was linked in the inspected account. Existing admin-published schedules remain supported. |

## Live synchronization and limits

A valid authenticated AMS connection is reused; source refreshes are bounded to the existing two-minute minimum, with one-second progress polling during work. Only changed content revisions reload the dashboard. The latest marks report now bypasses the historic-report cooldown; remaining history is completed in bounded follow-up passes. This is not a full university scrape every second, and no measured network-speed guarantee is made.

The university expired the browser session during the audit; the user completed another login/CAPTCHA. The application cannot remove an upstream university session expiry or bypass its CAPTCHA. It preserves saved records and requests a genuine reconnection when needed. Compare the app with AMS on representative accounts before student-wide rollout; different programs, unpublished semesters and future portal layouts need validation.

AMS is primary. A fresh deployment leaves the optional results connector off. An administrator or assigned source manager can enable a valid HTTPS login path on results.veltech.edu.in using existing source settings. An enabled results portal supplies only reports it actually publishes, and cannot substitute for primary attendance/timetable/internal data. The currently unavailable results site was not claimed as successfully live-tested.
