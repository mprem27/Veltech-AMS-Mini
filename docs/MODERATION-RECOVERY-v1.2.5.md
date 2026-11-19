# Fix the saved-private content-check message on AWS Compose

The screenshot is the Campus backend deliberately retaining a submission while its checker is not configured. v1.2.4 could leave these failed jobs waiting for a manual retry. v1.2.5 recovers eligible saved checks automatically once a matching authenticated worker is ready. A code ZIP or APK does not provision the server worker, its models or media mount.

## Update and start the existing private checker

Merge the v1.2.5 Campus AND moderation source. Keep the original database, media, signing keys and private environment. Use your current AWS Compose file. These Linux/AWS commands use `compose.production.yaml` as the example; replace that argument with the SAME deployment file already running your app. Do not start a second independent project/database.

```bash
# Project root on your existing AWS server:
node scripts/setup-moderation.mjs
# This preserves a valid existing key and creates only .private/moderation.env if missing.
# Review the existing opt-in overlay and your media volume before applying:
docker compose --env-file .env.production -f compose.production.yaml -f compose.moderation.yaml config --quiet
# After your deployment review/approval:
docker compose --env-file .env.production -f compose.production.yaml -f compose.moderation.yaml up -d --build campus moderation
# Inspect dependency download and runtime readiness:
docker compose --env-file .env.production -f compose.production.yaml -f compose.moderation.yaml ps -a
docker compose --env-file .env.production -f compose.production.yaml -f compose.moderation.yaml logs --tail=100 moderation-models moderation
# Inside Campus, using its actual runtime environment and private Docker DNS:
docker compose --env-file .env.production -f compose.production.yaml -f compose.moderation.yaml exec campus node campus/scripts/moderation-doctor.mjs
```

The overlay already includes the pinned model-download dependency and same-host media mount. Review existing custom Docker/Compose changes and do not replace your deployment file blindly. The three opt-in files remain `compose.moderation.yaml`, `docker/moderation.Dockerfile`, and `docker/campus.moderation.Dockerfile`. If first enabling them after a guarded source merge, copy/review these files individually as explained in the upgrade guide. Existing production files were not changed in this delivery.

Campus must receive `MODERATION_URL=http://moderation:8010` and the SAME `MODERATION_SERVICE_KEY` as its checker. The overlay supplies them. Do not put the key in Vite, browser code, the APK or Git. Do not expose port8010 publicly. A key mismatch is now detected by authenticated `/ready`; a public `/health` alone could not verify the key previously.

`models_loading` is expected briefly during startup. The doctor exits nonzero until ready; rerun after initialization. Failed dependency/model loading is retried every minute, and Campus polls readiness with a short cache. Existing job backoff can add several minutes before a saved failed job is eligible again. Model inference also takes time; no immediate/perfect classification promise is made.

## Diagnostics and repair

Admin -> Moderation -> Local content screening -> Check service connection shows a safe reason. The CLI prints the same safe result and does not print service keys.

| Reason | Action |
|---|---|
| configuration_missing | Recreate Campus with the moderation overlay/env and its private URL/key. |
| authentication_failed | Match the private key on Campus and worker, then recreate the affected services. |
| worker_upgrade_required | Rebuild the moderation image from the matching v1.2.5 source; it needs authenticated `/ready`. |
| unreachable | Check the moderation container, private Docker network/DNS, TLS if remote, and container logs. |
| models_loading | Wait for loading. Readiness responds while the model loader runs in the background. |
| models_missing / receipt mismatch | Run the pinned model download dependency into its existing model volume; preserve the receipt. Never substitute random model revisions. |
| missing_ffmpeg / missing_ffprobe / missing_tesseract / missing_ocr_languages | Build/use the provided moderation Dockerfile with decoder and eng/tam/hin OCR packages. |
| media_unavailable / repeated file-check errors | Check the shared media path/mount and file permissions. A ready model does not make separate disks share uploads. |

If a container repeatedly exits or is OOM-killed, inspect Docker's state/resource usage before retrying. The existing ML stack needs substantially more memory than a tiny app-only VM; adding it to an undersized host can overload the origin. Its Compose memory limit is a ceiling, not extra RAM. Run the worker on suitable existing resources or a separate privately connected host with the same media view. No larger/paid instance was created here.

## Verify publication

1. Confirm the admin/doctor reports ready. Post one harmless test caption/photo; it should check and publish once. Eligible older service-failed jobs resume without resubmitting.
2. A flagged test report stays private for authorized review; only an admin with update access may turn off post/reel screening. Already restricted media is never released by automatic recovery.
3. If the checker stops, new jobs wait without being labelled bad. On recovery, queued/eligible saved jobs resume. Missing/corrupt media and publication-permission failures remain private and require correction/retry.
4. Stories should publish directly without a submission review job. Check author Seen by, archive and privacy with another authorized test account.

Existing MODERATION-v1.2.2.md documents model inventory, pinned files and full-pipeline calibration. Its old manual-review-on-failure descriptions are historical; v1.2.5 distinguishes flagged review from incomplete/service failure. No calibration dataset or universal prediction accuracy was supplied by this update.

## Labelled evaluation tools

The existing full inference evaluator remains `python -m app.evaluate --dataset ... --models ... --media ... --output ...`. Keep calibration and test splits separate.

For already collected scores, `python -m app.evaluate_scores scores.jsonl --thresholds thresholds.json --output report.json` evaluates only explicitly labelled categories. Each JSONL row is like `{"scores":{"sexual":0.1},"labels":{"sexual":false}}`; thresholds are category-to-number or category-to-`{"review":0.65}` mappings. Missing labels are unknown, not negative. The output is aggregate metrics without text/media/user identifiers; it does not train a model, change admin thresholds or establish accuracy for another dataset.
