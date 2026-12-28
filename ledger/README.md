# Personal inventory

Build with Node 24.24 using `node ledger/build.mjs OUT`. Choose a new folder outside Git. Run `node OUT/ledger/server.mjs` or open `OUT/ledger/start.cmd` on Windows. The Windows launcher opens the local Sortit app at http://127.0.0.1:18741/ in Edge. No login, encryption or WAN access. Other processes on the computer can access it. Store backups privately.

The personal site uses the main UI and inventory log. GET /events returns fixed layout places plus committed events. POST /api action append accepts one revision-checked group. On rejection, the client must not report a saved change. The local write is synchronous. A slow disk can delay the UI. The static demo keeps separate browser storage.

Optional private files OUT/profile/layout.json and OUT/profile/sun.mjs stay outside Git. Only install trusted, reviewed code. Without a profile the site uses the example layout without sample items. Preserve layout IDs and seed order across upgrades. The database backup excludes the profile, browser photos and app code. Preserve these separately. The app log uses W,D,H. The card API uses W,H,D.

Data lives in %LOCALAPPDATA%/Sortit/personal.sqlite on Windows. GET /backup downloads a SQLite snapshot. Verify a copy with `openLedger(copyPath).read()` and close the connection. Stop the service before restoring. Preserve the old database separately.

For assistant intake, GET /api and match existing records first. POST /api as application/json with current revision, action "save", optional existing id and data. Edits merge fields; traits replace the list. Use purchased as YYYY[-MM[-DD]], purchaseKop and valueKop as total integer kopecks per card, count as units. Unknown price is null. Model, productUrl, modelUrl and sizeMm [width,height,depth] are optional. Record the sizeSource and exact variant. No automatic URL fetch. Observations use local receipt time. Keep uncertain claims in notes. Check returned changed id and row before reporting success. Reconcile 409 before retry. Never override 422 without evidence of a distinct item. Archive/restore use revision, action, id.

Verify with `node --test ledger/ledger.test.mjs inventory/index.test.js web/store.test.js`.
