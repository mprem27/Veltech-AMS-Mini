# v1.1.1 implementation plan

Base: sanitized local v1.1.0 release (3423ade). Preserve package ID, original logo, internal academic identity bindings, role boundaries and production configuration. Work only in this checkout; do not modify the existing installation or database.

1. Android activity/camera restoration, safe capture recovery, owner-scoped story draft recovery, and separate native/browser launch-animation policy.
2. Verified university email presentation across student/admin views; readable default short-name_VTU usernames with collision handling and safe migration of generated names only. Fresh student sign-in always verifies AMS; saved credentials remain for authorized in-session sync.
3. Compact social feed with horizontal suggestions, actionable reel cards, bottom-sheet report/options, story sharing and a refined portrait editor/player. Retain bounded media, private-account permissions and heuristic ranking; no untrained ML dependency.
4. Mobile academic record cards for credits/results, compact controls, source labels and exports; preserve raw records and calculation rules. Replace settings selects with switches or explicit choice buttons.
5. Staff-configurable feedback topics and event custom registration questions. Validate fields/answers server-side, preserve ownership/capacity/payment rules, and show event data clearly on student/admin screens.
6. Strengthen headers, input limits and authorization regressions. Review native permission and closed-app push flows; request permissions at the relevant feature, never silently grant them. Keep provider configuration explicit.
7. Regression suites, web/native build, UI review, code review and packaging. v1.1.1 uses an increasing Android versionCode. Only one new full ZIP (including preview APK and guides) belongs in new versions; older deliveries stay in the AMS root. No production deployment or release signing changes.
