# Local content moderation: deployment and operation

## Architecture and guarantees

The existing Campus API receives and validates an owned local upload, stores its private media record, and creates a durable job in `CampusCommunitySubmission`. A private FastAPI worker reads the SAME media storage read-only, checks local model outputs and returns scores/coverage. Campus alone decides whether to publish into the existing post/reel/story/comment models. There is no second social database and the browser cannot declare an upload safe.

All authors, including administrators, use this pipeline when local checking is configured. Clean, complete checks below the configured review thresholds publish automatically. Model failure, missing scores, unknown model revisions, uncertain language/transcription, frame/animation/OCR limits, context flags or missing coverage lead to private review. After three failed attempts the job remains available for manual review. Busy responses are retried without consuming the three failure attempts. Without the worker configuration new social content stays private for manual review; it is never silently approved.

Existing published content and academic records are retained; this release does not retroactively scan or rewrite the database. Posting pauses and per-student restrictions remain server-enforced. Profile uploads are private to their owner until asset screening approves them. Event/campus document publishing retains its existing authorized workflows.

## Model inventory and actual limits

Exact revisions, downloadable files and licences are in `services/moderation/app/model_manifest.json`. Bootstrap records SHA-256 digests in the model volume; startup verifies them. Runtime uses local files, `trust_remote_code=False`, safetensors for Transformers and no user-supplied URLs.

| Component | Purpose | Licence / limits |
|---|---|---|
| [Falconsai NSFW ViT](https://huggingface.co/Falconsai/nsfw_image_detection) | Binary normal/NSFW image screen | Apache-2.0; not a violence or child-safety detector |
| [Unitary Toxic BERT](https://huggingface.co/unitary/toxic-bert) | English toxicity, threats, insults, identity hate, profanity | Apache-2.0; campus performance requires calibration; no established Tamil/Hindi/code-mixed accuracy |
| [Google SigLIP base](https://huggingface.co/google/siglip-base-patch16-224) | Auxiliary graphic-violence prompt triage | Apache-2.0; relative similarity score, not a calibrated probability or validated gore classifier; never an automatic rejection basis |
| [faster-whisper tiny](https://huggingface.co/Systran/faster-whisper-tiny) | Local CPU int8 speech transcription | MIT; transcription can miss speech; non-English or uncertain output requires review |
| [Tesseract](https://github.com/tesseract-ocr/tesseract) | OCR with English/Tamil/Hindi language packs | Apache-2.0; OCR language support does not imply classifier support |
| [FFmpeg/ffprobe](https://ffmpeg.org/ffprobe.html) | Validate/decode video, sample frames, extract audio | Package licence depends on enabled codecs; Debian's packaged notices remain in the image |

`faster-whisper==1.2.1` is paired with `av==18.1.0`: PyAV 19 removed an argument used by that release ([upstream issue](https://github.com/SYSTRAN/faster-whisper/issues/1589)). Keep that pin until a newer combination is tested.

Spam/scam cues are conservative local patterns, not a trained fraud or malware classifier. No external image is downloaded. Links are not dereferenced or scanned for malicious websites. Zero false positives/negatives, full legal classification and accuracy percentages are not promised.

Video uses fixed samples every three seconds, a final-frame sample and up to sixteen scene-change frames. Sampling can miss brief content between frames. Animations over eighty frames, excessive scene changes and truncated OCR are held for review. Inputs remain capped at 25 MB and at the configured video duration (default 90 seconds, admin range 15-180). Decoder output, execution time and temporary files are bounded. A six-hundred-second scan deadline bounds processing; large videos can take time on CPU. The community UI remains responsive because processing is asynchronous.

Tamil/Hindi scripts and detected unsupported languages are held. Romanized and code-mixed language detection is imperfect; keep multilingual material under conservative human review until a representative validation set and a suitable licensed classifier are available. Educational/medical context is held instead of automatically rejected when scores are concerning.

## Enable on an existing Docker host

Use an existing configured deployment and database. Preserve `.private`, signing files and all persistent volumes. Start with an approximately 8 GB RAM host and two CPU cores; the worker allows 6 GB and one inference at a time. This is a capacity starting point, not a throughput guarantee. A 1 GB free-tier VM is insufficient for all loaded models. No paid API/credits are needed, but server/storage/electricity costs remain.

1. Merge this release using the upgrade guide. Verify `docker version` can reach the Linux container engine.
2. Run `node scripts/setup-moderation.mjs` once. It creates ONLY `.private/moderation.env`, keeps an existing valid key, prints no secret, and does not start services. Keep that file private and share it only between the Campus service and its private moderation worker.
3. Choose exactly one existing topology below; add the new overlay last. These commands are for the deployment operator and were not executed against production in this delivery.

Existing reverse-proxy deployment:

```powershell
docker compose --env-file .env.production -f compose.production.yaml -f compose.moderation.yaml config --quiet
docker compose --env-file .env.production -f compose.production.yaml -f compose.moderation.yaml up -d --build
```

Existing Cloudflare Tunnel deployment:

```powershell
docker compose --env-file .env.tunnel -f compose.yaml -f compose.tunnel.yaml -f compose.moderation.yaml config --quiet
docker compose --env-file .env.tunnel -f compose.yaml -f compose.tunnel.yaml -f compose.moderation.yaml up -d --build
```

The overlay uses new `docker/campus.moderation.Dockerfile` (includes ffprobe) and `docker/moderation.Dockerfile`. Existing deployment files are retained. Model bootstrap downloads only the pinned revisions into `moderation-models`; first startup needs Internet access, disk capacity and time. Do not interrupt downloads. The inference worker then runs offline with read-only model/media mounts, dropped capabilities, a bounded temporary filesystem and no published port. Allow network access only from Campus to the private worker; apply outbound firewall restrictions appropriate to your host. Never expose port 8010 through Cloudflare/public ingress. Do not run untrusted model code.

4. Check readiness and logs without printing environment files:

```powershell
docker compose --env-file .env.production -f compose.production.yaml -f compose.moderation.yaml ps
docker compose --env-file .env.production -f compose.production.yaml -f compose.moderation.yaml logs --tail 60 moderation-models moderation
```

For Tunnel, substitute the same three compose files used to start it. Admin -> Community moderation -> Local content screening shows worker readiness. A worker whose tools, OCR languages, model receipt or authentication key are missing is not ready. Campus retains its existing startup dependencies and does not wait for model bootstrap, so login and academics can remain available while models are downloaded or repaired. An unavailable worker leaves social content queued/private; failed checks become available for manual review after their retry limit. The worker starts only after its model bootstrap completes. Inspect readiness before enabling student publishing at scale. Never disable screening to auto-approve.

5. New schemas initialize on Campus startup. Older pending review rows need no destructive migration. Optional backfill, using the EXISTING private database URI in the environment, is dry-run by default:

```powershell
node services/campus/campus/scripts/migrate-moderation-v122.js
node services/campus/campus/scripts/migrate-moderation-v122.js --apply
```

Back up the database before `--apply`. Published content is not rewritten. Never change the database name during an upgrade.

Multiple Campus instances share one MongoDB job collection and the same immutable media volume/filesystem. Workers claim jobs atomically; do not put unrelated local media folders behind different instances. This version's model worker reads files, not arbitrary S3 URLs. Object-storage deployments need a trusted private mount/staging integration before enabling this overlay. Separate cloud hosts need an authenticated HTTPS private connection and equivalent file access; never send the service key over public HTTP.

## Staff workflow

Admin -> Community moderation has Pending, Checking, Failed, Appeals, Approved and Rejected queues. Only staff explicitly granted `moderation.sensitive` see Restricted cases. Existing limited moderator roles are not granted this permission automatically. Viewing needs `moderation:view`; decisions need `moderation:update`. Content removal retains its separate `moderation:delete` permission.

Inspect each flagged attachment and the caption/overlay; use video timestamp buttons to seek to concerning frames/audio. Findings are triage aids; scores are not ground truth. Approval/rejection needs a reason. Default auto-rejection is OFF, so concerning material normally goes to review. Category review/reject thresholds can be changed in Local content screening; keep review <= reject. Only deliberately calibrated extreme text/sexual scores can auto-reject when explicitly enabled; violence similarity remains review-only. Existing complete jobs use the current policy before publication. Decision reasons and appeal outcomes go to the existing inbox.

Authors see private submission status and can appeal rejected submissions with an explanation. Their status endpoint exposes no raw model scores or private transcripts. Comment checks update while the conversation is open; after it closes, Recent submissions remains the status source. Notifications depend on the existing delivery-provider configuration.

Inference leases may be reclaimed after a crash; stale results cannot publish. A persisted clean result resumes before publication. An in-progress publication is NEVER automatically taken over. If a process dies in `approving`, first drain/stop ALL Campus workers, back up the record, reset ONLY that affected row to pending/reviewReady true, remove its lease, then restart and approve recovery through staff review. Existing publication markers prevent duplicating posts/comments. Never reset a live publisher. Do not reject a partially applied publication; recover it first and use authorized removal.

## Child safety and retention

Generic NSFW, toxicity, OCR and similarity models cannot determine CSAM. A textual child-safety signal or explicit child-safety user report goes to a restricted institutional specialist. Reports quarantine the target and shared media; closing a report does not automatically restore quarantined content. Avoid copying/downloading suspected illegal media into ordinary moderation chats or exports. Use the institution's trained safeguarding/legal process and appropriate local reporting channels; do not establish an informal dataset. Specialist access, minimal evidence retention and deletion/retention decisions must follow applicable institutional/legal requirements. This code does not send material to outside providers or automatically file reports.

Temporary extracted frames/audio/OCR files are removed after each asset/job. Raw transcripts are not persisted; staff receive scores, flags and timestamps. Existing original uploads, submission payloads, audit entries and appeal reasons remain in your private database/storage until an authorized retention process removes them. Set a documented retention schedule and backups policy; this release does not invent a legal retention period or silently delete user data.

## Local development and calibration

Install Python 3.12 in an isolated environment, FFmpeg with ffprobe, Tesseract plus eng/tam/hin packs, then:

```powershell
python -m pip install torch==2.9.1 --index-url https://download.pytorch.org/whl/cpu
python -m pip install -r services/moderation/requirements.txt
$env:PYTHONPATH='services/moderation'
$env:MODERATION_MODELS='C:\private-models'
python -m app.download_models
# Set MODERATION_SERVICE_KEY privately (32+ characters), MODERATION_MEDIA_DIR
# to the SAME Campus upload directory, and Campus MODERATION_URL to localhost:8010.
$env:HF_HUB_OFFLINE='1'
python -m uvicorn app.main:app --host 127.0.0.1 --port 8010 --workers 1
```

Local executables outside PATH can be set using MODERATION_FFMPEG, MODERATION_FFPROBE and MODERATION_TESSERACT. Campus uses CAMPUS_FFPROBE. Do not put downloaded weights into source control or the ZIP.

No representative real-media accuracy benchmark was supplied. Before broad rollout, evaluate a licensed, consented labelled dataset with ordinary campus material, difficult benign/educational cases, supported-language text, synthetic adversarial edits and permitted harmful-content categories. Never collect illegal material. Include code-mixed examples for human review, separate calibration/test splits, privacy review and subgroup false-positive/negative analysis.

Offline evaluation:

```powershell
$env:PYTHONPATH='services/moderation'
python -m app.evaluate --dataset private-evaluation.jsonl --models C:\private-models --media C:\private-evaluation-media --output private-evaluation-report.json
```

Each JSONL row has unique `id`, `license`, `source`, `split` (calibration/test), human `labels` (the category keys in shared/moderation-policy.mjs), optional `texts` and optional `assets`. Assets have a 48-hex local filename key, SHA-256, byte size, kind and MIME, like the API. Use an isolated media directory and publish no private evaluation material. The tool reports per-category precision/recall/FPR/FNR and a calibration threshold sweep; missing denominators are null, not invented accuracy. Do not tune on the held-out test split. Automated fixtures only verify software behaviour; synthetic colour markers and mocked OCR are not a model accuracy dataset.
