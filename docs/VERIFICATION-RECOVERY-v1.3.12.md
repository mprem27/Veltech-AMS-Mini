# Recovery build verification — 19 November 2026

| Suite | Passed | Skipped | Failed |
| --- | ---: | ---: | ---: |
| Frontend, including rendered sign-in and source-controller tests | 608 | 0 | 0 |
| Campus API, including security and recovery integration | 582 | 0 | 0 |
| Academic API | 332 | 1 | 0 |
| Android generation and JVM policy checks | 28 | 0 | 0 |
| Re-export/secret-exclusion regression | 1 | 0 | 0 |
| Total | 1551 | 1 | 0 |

The existing optional PDF fixture is skipped. Tests use fictional identities, temporary files and isolated MongoDB databases. No real student was deleted or changed. All reported suites completed with no remaining failures. The first UI run exposed dependency resolution in the isolated component harness and a missing router wrapper; these were corrected, and all 608 frontend tests passed in the final run.

The new regressions verify the controlled 503/refusal with Retry-After can open only a recently verified, active existing application account after its browser-bound single-use app code. Wrong passwords, stale verifiers, disabled users, new identities and ordinary busy responses cannot use that recovery path. Application authentication rejection is never treated as a university outage. Source-pausing tests verify no repeated credential requests, no replacement of the old linked token, continued safe status reads and unchanged previous successful sync timestamps. Manual fresh verified college connection can reset the source pause.

Actual Vite and Gradle builds succeed. The package is in.velstudents.veltechams, version 1.3.12/code20334, minimum Android API24 and target API36. APK v2 signature verifies with the same test certificate as the previous preview. Every bundled web file matches the current frontend build byte for byte; the machine-readable receipt gives the exact file count and APK hash. Original logo hash is unchanged. Production release config, Dockerfiles and Compose configuration are unchanged.

This is a **test-signed recovery build**, not a published production APK. A physical Android phone, production provider delivery, AWS/Azure deployment and fresh live AMS fetching were not tested. The Academic parsers and 128-owner synthetic isolation test remain covered by the academic suite; simulated tests do not prove complete data for every college account.

The last inspected unauthenticated login response from AMS refused backend access with HTTP403 and a browser-only message. No new source request was made to circumvent that refusal. Fresh automatic university retrieval remains unavailable while refused; application recovery and the official browser link do not create an AMS session. No college API key was generated. See RECOVERY-BUILD-v1.3.12.md for the exact limitations.

The existing content moderation implementation and its self-hosted configuration are retained. Its standalone model suite was not rerun in this build; the complete Campus API suite includes the existing publishing, restriction and moderation-worker integration checks. No new ML model or paid dependency was added.

ZIP CRC, manifest uniqueness, all payload hashes, source inventory, private data/file exclusions and the nested APK assets are checked after export. The resulting archive receipt is kept with the local delivery artifacts, outside the ZIP to avoid a self-referential archive hash.
