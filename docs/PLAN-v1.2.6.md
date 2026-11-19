# v1.2.6 inspection and implementation plan

Branch: codex/v1.2.6-ams-source-coverage. The existing React/Vite, Node Campus, FastAPI Academic and native WebView Android shell were inspected before edits. No new runtime dependency, framework migration or database migration is needed for the confirmed problems.

| Priority | Affected files | Purpose and evidence |
|---|---|---|
| P1 | services/academic/app/services/ams/attendance_grid.py, academic_pages.py, storage.py; frontend/src/lib/attendance.js | Retain explicit matrices without summaries, preserve old totals for recovery, show labelled available-period calculations; verified against 384 source marks. |
| P1 | services/academic/app/services/ams/report_views.py | Accept a checked radio without its omitted handler, prioritize current terms and retain bounded historical traversal; recognized result choices improve from 12 to 18. |
| P1 | academic_pages.py, result_merge.py; frontend academic-marks.js/academic-results.js/workspace-cache.js | Keep model-lab reports separate from ordinary labs without losing maxima or export/cache fields. |
| P1 | college/parser.py, student_service.py, routes/campus.py, ams/content_version.py; Profile.jsx | Capture source mentor contact and ensure private personal-detail updates trigger a fresh dashboard read. |
| P2 | services/campus/campus/services/university-sources.js; SecondaryResults.jsx | Leave an unconfigured optional results source off while preserving existing explicit admin settings and URL/identity restrictions. |
| P1 | Academic/frontend/Campus regression files | Cover source variants, stale totals, duplicate/conflicting periods, all radio modes, newest-term checks, opt-in and existing ownership/security behavior. |
| P2 | scripts/export.py | Prune private/dependency/model/build directories before descent and verify the retained source inventory. |
| P2 | Android preview configuration and release guides | Build matching version 1.2.6/code20330 with the existing package, logo and test signer; publish nothing. |

Source-only unknowns are reported in AMS-COVERAGE-v1.2.6.md. No machine-learning extractor is introduced: unknown university values must not be invented. Existing self-hosted content models and moderation recovery remain, with their regression checks. Production AWS/Azure/Cloudflare configuration is not altered.
