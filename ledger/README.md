# Personal inventory

Build with Node 24.24 using `node ledger/build.mjs OUT`. Choose a new folder outside Git. Run `node OUT/ledger/server.mjs` or open `OUT/ledger/start.cmd` on Windows. The Windows launcher opens the local Sortit app at http://127.0.0.1:18741/ in Edge. No login, encryption or WAN access. Other processes on the computer can access it. Store backups privately.

The personal site uses the main UI and inventory log. GET /events returns fixed layout places plus committed events. POST /api action append accepts one revision-checked group. On rejection, the client must not report a saved change. The local write is synchronous. A slow disk can delay the UI. The static demo keeps separate browser storage.

The builder copies only the available scene files from `profile/` into `OUT/profile/`: `layout.json`, `sun.mjs`, `interior.js`, `outside.html`, `yard.json` and `weather.json`. The daylight option requires `sun.mjs`. Without a profile the app uses the example layout without sample items. Keep personal overrides only in the installed copy and review scripts before use. Preserve layout IDs and seed order across upgrades. The app log uses W,D,H. The card API uses W,H,D.

A new passport starts with a display title. Enter any address locally. Existing home and room cards keep their IDs and edits. The SQLite backup includes inventory, stored photos, apartment records, documents, readings and safety entries. Preserve the profile, app code and any unmigrated browser data separately. The JSON export is a partial inventory copy.

The optional weather client sends city coordinates rounded to two decimal places to Open-Meteo. Photo analysis and two-photo comparison require explicit confirmation, an authenticated Codex CLI and network access. They send a resized image, a crop or a collage to OpenAI. Review the preview for private details before sending. Manual entry and local attachments do not require the CLI. The local safety log uses manual observations. It does not monitor sensors.

Data lives in %LOCALAPPDATA%/Sortit/personal.sqlite on Windows. GET /backup downloads a SQLite snapshot. Verify a copy with `openLedger(copyPath).read()` and close the connection. Stop the service before restoring. Preserve the old database separately.

For assistant intake, GET /api and match existing records first. POST /api as application/json with current revision, action "save", optional existing id and data. Edits merge fields; traits replace the list. Use purchased as YYYY[-MM[-DD]], purchaseKop and valueKop as total integer kopecks per card, count as units. Unknown price is null. Model, productUrl, modelUrl and sizeMm [width,height,depth] are optional. Record the sizeSource and exact variant. No automatic URL fetch. Observations use local receipt time. Keep uncertain claims in notes. Check returned changed id and row before reporting success. Reconcile 409 before retry. Never override 422 without evidence of a distinct item. Archive/restore use revision, action, id.

From the repository root run the serial checks with Node 24.

```sh
node --test --test-concurrency=1 "ledger/*.test.mjs" "ledger/tests/*.test.mjs" "{inventory,trips,capture,equipment,care,scene,web,packing}/*.test.js" "web/*/*.test.js"
```

The package check uses a temporary folder outside the checkout, a loopback port and an in-memory database. The vision tests use synthetic fixtures and simulated responses.
