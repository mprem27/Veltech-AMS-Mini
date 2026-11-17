# v1.1.3 review

Reviewed against v1.1.2 on the isolated `codex/v1.1.3-resilient-login` branch.

1. Login transport waited up to 165 seconds and could outlive a proxy deadline. Added cancellable academic login/challenge deadlines, a shorter Campus/frontend deadline chain and a brief outage circuit. No automatic replay of credentials or source mutations.
2. A fresh student login depended entirely on college availability. Added a separate, bounded application recovery proof for recently verified students. It does not impersonate university authentication. Negative tests cover credential rejection, code replay, wrong browser, stale/changed password, disabled accounts, expiry and concurrent consumption across two Campus servers.
3. Rolling application sessions would otherwise extend recovered access indefinitely. Added an absolute maximum expiry and excluded bounded sessions from rolling extension. Existing normal session renewal and logout tests remain in place.
4. University clients and prepared challenges are process-local. Added deterministic routing for new browser owners and persistent trusted node pinning for authenticated records, source refresh and logout. No cookie/session state is guessed or silently migrated. Shared database/keys and single-worker/sticky academic nodes are explicitly required.
5. Upstream HTML and detailed errors could reach student screens. Added a shared bounded message filter, friendly proxy errors and diagnostic request IDs. Server logs avoid request bodies, passwords, tokens and upstream response dumps.
6. A visible preview remained resident when Data Saver/autoplay changed because its observer effect returned without clearing visibility. Clear preview state and release its source on those transitions and native pause/memory pressure. Regression tests exercise actual React mounts and source release.
7. Sync status contained technical lease/report descriptions. Replaced these with connection and saved-record language while retaining timestamps and incomplete/retained states. Regression tests caught an obsolete variable during this refactor; it was corrected before packaging.
8. Overview actions were long to scan on phones. Added permission-filtered action search and direct section links, retaining existing role boundaries.

9. The supplied blank Community screenshot matched a real cascade conflict: Android set a sticky top inset while the mobile release stylesheet made the same navigation fixed to the bottom. Both insets stretched its white surface over the page. Removed the inherited top inset, explicitly bounded the bottom navigation, and added cross-stylesheet width regression coverage with the previous source as a failing baseline. Added retryable route error boundaries for students and administrators.

Production configuration, deployment files, signing keys and original logo were retained. No production release was published. External college availability, origin health, account-specific source layouts and actual phone/provider behavior remain acceptance requirements. Automated security tests do not establish immunity to compromise.
