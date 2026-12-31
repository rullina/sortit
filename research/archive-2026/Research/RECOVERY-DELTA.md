# Recovery review | Hold combined release

[PR 7 baseline B and C](BASELINE.md) at `b02ad84e156ed08c2378ecfe03654754c925d2fa`. Source and recorded synthetic results only. No new runs or live provider evidence.

## B. Keep the photo isolation trial

Desk 05 `e7db02430f4fc35893bd0cb42ccf63fd6d9da0b9` filters `web/photos.js` keys by home, generation, item and creation event. Keep unscoped legacy bytes detached and explain recovery from an existing photo-inclusive file. [W3C data minimization](https://www.w3.org/TR/privacy-principles/#data-minimization).

Desk 08 recorded 3/14 baseline (HQ/workers/08/retests/b02ad84-photo.log) and 22/22 candidate (HQ/workers/08/retests/e7db024-photo.log) with simulated IndexedDB. Desk 05 Chrome 160 (HQ/reports/05.md) retained the original photo in a normal backup. Clean/reload and reused-ID exports dropped the old head key, and the reused card lost the stale thumbnail. Reject if a valid photo disappears silently or an old photo resurfaces during combined restore.

## C. Keep guarded replacement, block stale writes

Desk 05 `f0278e3a5b2956070375848b99ad1749fb0afc43` stages recovery and primary writes before changing the view or importing photos. Chrome quota failures preserved the original after reload. Paired with Desk 10 `63955000e7ebf40cb62e4a99e96ca3746213e1cd` app/cloud, 25/25 checks passed (HQ/workers/08/retests/probe-6395500-f0278e3.json), including an explicitly temporary undo.

Extended checks passed 6/12 (HQ/workers/08/provider/followup/deep-6395500-f0278e3.json). A delayed callback overwrote a newer inventory despite obsolete-listener protection. A stale manual edit crossed generations. Malformed trip or kit data broke replay or trip checks.

Recheck durable generation before accepting edits or callbacks and validate incoming batches before saving. [HTML storage semantics](https://html.spec.whatwg.org/multipage/webstorage.html#the-storage-interface). Reconsider only after both suites pass on one combined build, quota and photo checks survive reload, and both acknowledged edits survive immediate two-tab closure. Separate tab candidate (HQ/reports/05.md) retained only one before notification.
