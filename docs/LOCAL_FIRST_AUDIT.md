# Academic storage and sign-in in v1.2.9

| Surface | Where records are kept | How students gain access |
| --- | --- | --- |
| Website with a verified AMS connection | The configured academic server database remains the source for synchronized records. The browser keeps a time-limited encrypted IndexedDB snapshot. | The existing AMS sign-in form requires the student's credentials and the university CAPTCHA. |
| Website academic workspace | Passphrase-encrypted IndexedDB for this browser profile and website origin. A temporary session keeps records in memory. | Open Academic workspace, create or unlock a workspace and import a supported file or enter attendance. |
| Android academic workspace | Passphrase-encrypted IndexedDB in the app's bundled WebView. A temporary session keeps records in memory. | Android opens the academic workspace at startup. Open official AMS launches the university site. Import records into the app after signing in there. |
| Community on web and Android | The existing shared Campus backend and its configured database. | Sign in with a provisioned Campus account. |

The passphrase vault uses AES-GCM with a key derived from the passphrase and a random salt. Only the encrypted envelope is saved. Each write uses a new nonce, and a conflicting write in another tab requires reopening the workspace. A locked workspace discards its in-memory key. An encrypted backup can move records between browser profiles and the Android app.

The automatic web workspace cache and the passphrase vault have different purposes. The existing web cache helps a signed-in student reopen the last verified snapshot. It is device-bound and accessible to the app's origin. The independent vault requires its own passphrase and never sends imports, manual entries or backups to Campus or AMS. Signing out clears the remembered web account cache. Use **Delete local workspace** to remove a passphrase vault. Browser site-data deletion or app uninstall can erase device copies. A backup and its passphrase are needed to recover those copies.

## Local input formats

- CSV files need one header row and a `kind` column. The record types are `summary`, `records`, `timetable`, `courses`, `results` and `examinations`.
- JSON accepts those record categories as arrays at the top level or under `academic`. Attendance summaries can use `subjects` or `summary`.
- Dates use `YYYY-MM-DD`. Class times use 24-hour `HH:MM`. Results need `courseCode` and `semester` and can include a grade and assessment marks.
- Import up to 4,000 rows from a file up to 4 MB. The import preview shows the supported fields before saving. A merge keeps unrelated records and fills in supplied fields on matching records. Replace requires confirmation.
- Encrypted `.vams` backups require the source passphrase. The app can also open a compatible unexpired academic library saved by an earlier version on the same origin.

```csv
kind,code,name,present,total,semester
summary,CS101,Computer Science,9,10,1
```

## AMS access

The official login page remains the place to sign in and solve the university CAPTCHA during a server connection refusal. Opening it does not authenticate the Campus account or transfer a session. The existing web sync is available when the AMS server accepts the backend's connection. The manual import route is independent of that connection. The secondary portal is never required for the local workspace.

The reference provided the offline and official-browser workflow. The selected web storage policy also keeps the authenticated server store and existing encrypted browser cache. Android uses the existing WebView runtime for the passphrase vault.
