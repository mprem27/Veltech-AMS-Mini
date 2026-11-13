# v2.2.1 performance evidence and limits

Measured locally on 13 November 2026 against the delivered v2.2.0 source. Fixtures use fictional accounts and data. These are payload and rendered-element measurements, not phone FPS, decoder memory, startup latency or production throughput.

| Measurement | v2.2.0 baseline | v2.2.1 | Interpretation |
| --- | ---: | ---: | --- |
| First community summaries | 200 items from `/feed` plus `/reels` | 12 mixed items | Older data loads on demand |
| Serialized JSON in the fixture | 1,389,482 bytes | 10,092 bytes | 99.27% fewer first-page bytes; not total-session bytes |
| Mounted videos in the actual React viewer with 100 reels, active index 50 | 100 | 3 | Active and adjacent players; 100 stable scroll slots remain |
| Video elements in 100 new gallery preview cards | Not used as the comparison metric | 0 | Posters/placeholders avoid opening preview players |

The payload fixture contains 100 posts, 20 fictional comments on each, and 100 reels. The new summary endpoint omits full comment threads. Actual accounts with fewer comments will have a different reduction. MongoDB runs locally without a production load generator. The final access query joins candidate authors inside the database instead of transferring every active account into Node on each page. No database latency or scalability claim follows from the payload result.

Raw count evidence is in `evidence/v2.2.1/community-payload.json` and `reel-residency.json`. Regression tests exercise cursor boundaries and privacy, album ownership, report concurrency, rollback/draft retention and actual connected-feed append order.

## Reproduce

Install the locked frontend and Campus dependencies. Run an isolated MongoDB on loopback for Campus tests, and use the normal suites:

```powershell
npm --prefix frontend test
npm --prefix services/campus test
npm --prefix android test
```

The focused fixtures are `frontend/tests/reel-residency-v221.test.js`, `frontend/tests/feed-order-v221.test.js` and `services/campus/campus/tests/community-performance-v221.test.js`. Set `REEL_BASELINE_PATH` to the retained v2.2.0 `ReelViewer.jsx` to rerun the old/new renderer comparison. Optional `REEL_BENCHMARK_OUTPUT` and `COMMUNITY_BENCHMARK_OUTPUT` write the JSON summaries. No real university request is made by these fixtures.

## Technology decisions

Bounded web players, native lifecycle hooks, cursor summaries, lazy image decoding and the existing encrypted owner cache address observed problems without adding a second UI or storage stack.

- WorkManager is appropriate for deferrable native tasks, but its periodic work has a [15-minute minimum](https://developer.android.com/develop/background-work/background-tasks/persistent/getting-started/define-work). It cannot implement second-by-second background AMS sync. Existing notification jobs/provider delivery remain; no worker migration was justified here.
- Room would add a second persistence layer alongside the encrypted IndexedDB workspace. Retain the current store until a measured native-only data need justifies migration.
- [Media3](https://developer.android.com/media/media3/exoplayer) is a candidate if physical-device measurements still show decoder/playback problems after bounding WebView media. It was not added without that comparison.
- Coroutines would require introducing Kotlin for current Java executor work; no demonstrated benefit warranted that change.
- [Baseline Profiles](https://developer.android.com/topic/performance/baselineprofiles/overview) require recording and comparing real application journeys on appropriate devices. No fabricated profile was shipped.
- Compose, native paging/list/image libraries and ViewPager2 were unnecessary for these React screens. Existing Android secure-storage and key boundaries remain.

## Physical-device acceptance still required

Use a low-memory phone and a current mid-range phone. Record cold/warm startup, frame times/jank during at least 100 feed items and 50 reel transitions, process memory before/after repeated viewer exits, keyboard insets, system Back, data saver, offline retry, notification delivery and account switching. Compare the same media/network conditions with the baseline. Check real AMS fields against the official account and source timestamps. Those device and private-account results were unavailable in this workspace and are not claimed as passed.
