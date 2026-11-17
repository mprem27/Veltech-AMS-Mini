# v1.1.2 implementation plan

Baseline: exact v1.1.1 delivery, isolated on `codex/v1.1.2-admin-sync`.

1. Student authentication: prepare a fresh, browser-bound university challenge before issuing a new student session. Keep staff credentials local, preserve remembered-password reconnection, and prevent legacy student password endpoints from skipping source verification. Files: PortalLogin, portal-login routes, academic portal_login, auth regression tests.
2. Continuous academic refresh: separate upstream reconnection from application-session revocation; continue supported secondary-result checks and discover recovered AMS connections. Include secondary completion in snapshot invalidation. Files: workspace-loader, source-refresh, sync regression tests.
3. Administration: simplify the overview into priorities, operational metrics, publishing shortcuts, schedule and activity panels; add permission-filtered navigation search and honest refresh status. Parallelize independent overview counts. Files: AdminHome, AdminShell, admin-workspace, admin-directory, release CSS.
4. Phone layout and Android: correct intrinsic grid/flex overflow in academic and community screens; reduce background timer work; recover cleanly when Android removes a WebView renderer. Keep the existing WebView architecture, origin restrictions, logo and application ID. No dependency migration.
5. Security: test fresh-login/challenge ownership and staff-role separation; reject cross-site authenticated API reads, retain CSRF/origin checks, protect sensitive sign-in caching, and check runtime dependencies. No claim that software can be impossible to compromise.
6. Verify frontend, Campus API, academic service and Android regressions; build the web bundle and a clearly labelled test-signed preview APK; review the diff and export a sanitized full project ZIP with checksums and upgrade instructions.

Production environment, deployment topology, original signing keys and production release configuration remain operator-owned. No deployment, remote push or APK publication is included. Live AMS acceptance needs the student's own account; closed-app push and Android smoothness need a physical device/provider test.
