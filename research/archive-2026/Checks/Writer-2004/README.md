# Two tabs, one writer

**27 December 2026 · 20:04 UTC · Offline rehearsal.** Open the tested file in a separate empty Chrome profile. Use only the built-in example. Keep older copies, personal records, backups and photos separate. The file stores edits in the browser. Moving or copying the HTML can change which records appear.

| Fresh test | Standalone file | Served bytes |
|---|---|---|
| Second tab tries to write | [Read-only warning](file-busy.png) | [Read-only warning](served-busy.png) |
| Browser refuses locking | [No write](file-denied.png) | [No write](file-denied.png) |
| Browser lacks locking | [No write](file-denied.png) | [No write](file-denied.png) |

All six cases passed. A second tab could read the earlier edit but could not replace it. After the first tab closed, Reload gave the second tab write access. A fresh reopen showed both accepted edits in order. The [record](receipt.json) covers Chrome 160 in disposable contexts with graphics disabled. The [earlier rehearsal](../Primary-1942/README.md) allowed four writes that should have been refused. Its hardware result belongs to that earlier build.

## What is still open

A previous-record restore can lose the older recovery copy. A rejected Undo can disagree with the state after reopen. This file does not include the separate [flat bag repair](../Bag-1951/README.md), the narrow-screen focus corrections or a verified migration path. No existing-profile or shared-client upgrade. Keep the draft on hold.

Product `3ab9c06aa494b0beb405bff46db3522669096675`. QA build `2b2cbebbba51a0fd411da8b6e7b3afd37b0db21d`. The independent check matched 254 product tests, six runner tests, three presets and eight transport checks. The corrected integration sequence requires its own checks.

Standalone SHA-256 `8dec44c2f7d6eb0ecf586e198ebe898a0c07481ac3f1511f79cf6ca4d21d3ebd`.

[Return to Start](../../README.md) · [Known limits](../../Limitations.md)
