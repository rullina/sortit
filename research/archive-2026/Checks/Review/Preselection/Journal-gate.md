# Journal preselection | 08 · 17:38 UTC

All four SHA-256 values matched the 05/JOURNAL.md handoff. The headers name seven distinct paths. Inventory includes its test. The store diff uses plain unified headers. Keep the 62a0687 guarded store. A rollback of inventory alone would leave the Journal timestamp consumer without its comparator import.

| Evidence under evidence/05 | SHA-256 | Destination paths |
|---|---|---|
| journal-actions/store-005e0fb.patch | 4DF85AAB12133F95C10F7A7A7DB7193407314D8F024C437FC6E39A00056DE0A7 | web/store.js |
| journal-reviewed/over-62a0687.patch | 13FCAC93F2EFACBC42702D11EBCE4ED8591943AE53496A240CEA85CB9668C023 | web/journal.js, web/journal.test.js, web/store.test.js, web/views/journal.js |
| event-instants/over-6b75297.patch | 3E85B4F657CCACD1EFD2584A336F87054D3C94C37046A6880D919261455EDF0E | inventory/index.js, inventory/instants.test.js |
| journal-instants/over-5815bbd.patch | 1EAF4D948B249A736D7A9A23ADC924895F38692983373A76E252A92740A41576 | web/journal.js |

**Open gate after confirmation.** The reviewed web/views/journal.js takes the review and clears it before app.send. A successful in-memory action may still fail persistence. In a synthetic trial, confirm one complete multi-event correction, fail only its primary write, and compare memory, disk, warning and a separately reopened store. Clear quota, then force a later save. Require exactly one void per reviewed member, no duplicate or partial correction, and an accurate pending warning until durability. Repeat after rolling back to the saved preimage in a new generation. No queued void may revive on the next unrelated save. Any new withdrawal needs fresh review. This tests persistence after a valid confirmation, distinct from stale click handling.

09O timing.mjs covers the 0/2/3 ms membership changes. Keep its original immediate-write verdict separate from deliberate re-review. The existing repair-native.log reports 23/23. At inspection repair.mjs referenced a missing repair-cases.inc and its callback disk adapter counted successful writes. That native log does not establish interrupted-write coverage. See also 05 journal-adversary/README.md for successful retry, cancellation and prior-state evidence.

Read-only source and disk review only. No patch application, execution of product code, browser or integration approval.
