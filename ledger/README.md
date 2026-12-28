# Personal inventory

Node 24.24, no install. Run `node ledger/server.mjs` or open `ledger/start.cmd` on Windows. Visit http://127.0.0.1:18741/. No auto-start, WAN, authentication or encryption. Local users/processes can access it. Backups contain all private history. Store privately. Separate from the browser demo and 3D scene, shares inventory event projection.

Data lives in %LOCALAPPDATA%/Sortit/personal.sqlite on Windows. GET /backup downloads a SQLite snapshot. Verify a copy with `openLedger(copyPath).read()` and close the connection. Stop the service before restoring. Preserve the old database separately.

For assistant intake, GET /api and match existing records first. POST /api as application/json with current revision, action "save", optional existing id and data. Edits merge fields; traits replace the list. Use purchased as YYYY[-MM[-DD]], purchaseKop and valueKop as total integer kopecks per card, count as units. Unknown price is null. Model, productUrl, modelUrl and sizeMm [width,height,depth] are optional. Record the sizeSource and exact variant. No automatic URL fetch. Observations use local receipt time. Keep uncertain claims in notes. Check returned changed id and row before reporting success. Reconcile 409 before retry. Never override 422 without evidence of a distinct item. Archive/restore use revision, action, id.

Verify with `node --test ledger/ledger.test.mjs inventory/index.test.js web/store.test.js`.
