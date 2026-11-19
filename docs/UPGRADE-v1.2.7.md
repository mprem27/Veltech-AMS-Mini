# Upgrade and run v1.2.7

## Merge with your Git checkout

1. Back up the database, media and private configuration. Commit your own pending source changes or save them on a separate branch.
2. Extract the new ZIP to a separate folder. Open the original Git checkout and create a branch: `git switch -c update/v1.2.7`.
3. Compare the extracted `veltech-ams-mini` folder with your checkout. Copy the updated source files and new files into the same relative paths. Keep your `.git`, `.env` files, production Android config, private signing keys, `uploads`, media, database files and deployment secrets. Do not replace them with examples or delete files using mirror-copy options.
4. Review `git diff --stat`, `git diff --check` and `git diff`. Resolve any overlap with your own changes. The new request-review service and component are required together with their route/model updates.
5. Run the checks below, then commit the reviewed changes and push your branch. Deploy using your existing process. This archive does not deploy itself.

The source archive retains the existing project structure. `frontend/dist` is a verified build, and `android/out/veltech-ams-mini-v1.2.7-preview.apk` is a matching **test-signed preview**. It cannot update a production-signed installation unless that installation already uses the same test certificate. Use your original production signing key and package ID for a production APK; do not replace the production key with the preview signer.

## Local development

Install Node 22.12+ and Python 3.12, and run MongoDB locally. Use the existing `.env.example` and service setup instructions to configure your own persistent service/encryption keys, database names and administrator credentials. Keep these files private.

```powershell
npm run setup
npm --prefix frontend run dev
```

Run the Campus API and Academic API in separate terminals using the existing project guide. The public frontend calls Campus; Campus calls the internal Academic API with the configured service key. Direct verified student AMS sign-in uses the real portal and official CAPTCHA. Never enable mock mode for college validation or expose an internal Academic API without its service key.

```powershell
node services/campus/campus/server.js
# In services/academic, after activating its Python environment:
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Follow the root README for the exact environment variable names and Compose deployment. On Docker Compose, rebuild application services after merging, preserve persistent volumes and keys, and use your existing configured moderation worker if automatic content checks are enabled. Do not run volume-removal commands to upgrade.

## College-wide operation

Every academic record, completion receipt and retained AMS client is bound to one verified student. Duplicate sync jobs for that owner are coalesced. Different owners are queued behind a bounded per-node source concurrency limit.

`AMS_SESSION_CAPACITY` configures retained sessions (default 100, allowed up to 5000); `AMS_SYNC_CONCURRENCY` controls source jobs (default 3, allowed up to 20). These are capacity controls, not a promise that the portal will support that load. Increase only after measuring server memory, latency and university limits. A single synthetic test of 128 owners used four active jobs and preserved isolation; it is not a university-scale load test.

Use one Academic worker per node because authenticated university clients are process-local. Existing Campus `ACADEMIC_API_URLS` routing remembers the selected source node for a linked client. Additional nodes need shared persistent keys/database/media where required and correct network boundaries. A process restart or actual university logout requires fresh source verification. Do not randomly rebalance a live university session between unrelated workers or put every student into one shared session.

## If AMS changes or refuses access

- Open official AMS separately to check whether it is available.
- An HTTP 403/refusal needs the university/server operator to permit that backend connection; this release does not bypass access controls or CAPTCHA.
- When a report layout changes, keep the student's existing data and review the affected module's safe diagnostics. Capture a minimal, sanitized report example and update the allowlisted parser/control mapping with a regression test. A new unsupported layout is not automatically or permanently repaired by a model.
- An administrator may update and enable a secondary source in the existing source settings. It cannot supply a report that it does not publish.

## Checks

```powershell
npm --prefix frontend test
npm --prefix services/campus test
# Academic environment, from services/academic (requires an isolated MongoDB):
python -m unittest discover -s tests
```

See `docs/VERIFICATION.md` and `docs/AMS-COVERAGE-v1.2.6.md` for actual evidence and source coverage limits. Never run deletion test workflows against real student accounts.
