# Sortit household research • PR7

**Keep the current product as the comparison. Repair false confirmations and cross-inventory recovery first.** Someone checking a camera kit needs to know what is still missing, what was intentionally left, and what will survive a reload. Another checklist would duplicate the existing independent checks and return sweep.

Research only. PR7 at `b02ad84e156ed08c2378ecfe03654754c925d2fa`, local branch `astra/01/research-evidence`. Evidence dated 27 December 2026 UTC. No product change, live inventory, owner study or approval. Findings describe the pinned source, not later repair branches. HQ controls integration.

[Round 2 evidence and dimensional controls](ROUND-2.md) · [Nine retest cases](ACCEPTANCE.md)

## Decisions in priority order

| Desk | Deciding observation | Recommendation and evidence |
|---|---|---|
| 05 / 08 / 10 | An empty inventory exported a prior photo entry. A failed replacement showed a different location from reload. | Isolate pictures by inventory generation, keep deliberate recovery, publish success only after persistence. [Observed controls](BASELINE.md) · [W3C](https://www.w3.org/TR/privacy-principles/#data-minimization) · [HTML](https://html.spec.whatwg.org/multipage/webstorage.html#the-storage-interface) |
| 06 / 08 | A checked head reported absent in the same bag still counted on both legs. An unrelated miss alone was harmless, but after a bag miss it erased that earlier doubt. | Reopen only relevant conflicts and check every attachment link. An unrelated search must neither create nor erase a conflict. Keep frozen history. [Warehouse precedent and reversal](1.2.md) · [Dynamics](https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/cycle-counting) |
| 03 / 06 | All five explicit exception types permit departure. Only three leave obligations, and none mean the item was carried. | Keep one departure action. Track leg outcomes and trip-wide obligations separately on Home and departure. [Production and travel evidence](1.3.md) · [Repack](https://firstsprout.app/apps/repack/reuse-packing-list/) |
| 06 | Two conversion paths dropped explicit fragility. An unrecognized item with no size dropped out of bag comparison. | Preserve protection, label unassessed items and withhold all-fit claims. [Packing controls](1.6.md) · [FedEx](https://www.fedex.com/content/dam/fedex/eu-europe/downloads/HowToPack_EN.pdf#page=5) |
| 07 / 06 | A power-only link masked video loss. The planner classified an unmeasured battery as full on a timer. A model edit retained the old manual. | Separate estimates, topology and verified state. [Equipment](EQUIPMENT.md) · [Care](1.7.md) · [Apple](https://support.apple.com/en-sg/111750) · [Horizon](https://help.horizonfitness.com/api/v2/help_center/en-us/articles/47019960556564.json) |
| 07 | An earlier zone check masked a later coarse report. | Keep the optional restart. Compare event order before suppressing the prompt. [Recovery test](1.4.md) · [Tracking study](https://pmc.ncbi.nlm.nih.gov/articles/PMC5428074/) |

## Two small design trials

- **Try first.** Focus one outstanding item from the existing task row. Reuse the current selection and textual fallback. A cabinet-only report must never produce a shelf marker. [OpenTTD precedent and controls](1.5.md) · [Original action](https://github.com/OpenTTD/OpenTTD/blob/37bd2743beee259eee9b4f74b8a2f9c44cef1c2f/src/news_gui.cpp#L569-L610)
- **Defer unless repeated mistakes appear.** Keep the existing place card. Trial a visible temporary location scope if similarly named shelves or stale notes defeat it. [Consumer comparison](1.1.md) · [Resolved complaint](HISTORY.md) · [Homebox fix](https://github.com/sysadminsmedia/homebox/pull/1040)

Apply [the acceptance cases](ACCEPTANCE.md) to the unchanged product and each proposed revision. Reuse [the existing pilot](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/docs/FIELDWORK.md) for a future authorized field comparison. No field study took place. A lab pass cannot establish user benefit. The pilot's timing thresholds are proposals. Do not run a field study during this synthetic batch.

## Evidence boundaries

- [Baseline methods](BASELINE.md) separate the actual Chrome clean-start download, Node fault injections, source inspection, and standalone simulation lineage. The selected suite passed 105/105. It excludes the intermittent bag solver test and cannot clear QA.
- [Equipment controls](EQUIPMENT.md) document exact synthetic counterexamples. Physical fit, restraint, electrical compatibility and device maintenance require independent evidence. Estimates remain estimates.
- [Historical issue check](HISTORY.md) traces a report through a duplicate and an unmerged change to the actual fix. A complaint is a test lead, not a prevalence estimate.
- The research priority sheet is in [RECOMMENDATIONS.md](RECOMMENDATIONS.md). Logs and screenshots stay outside Git under HQ/workers/01. See the [evidence index](EVIDENCE.md) and the separate HQ launch ledger.

## Coverage and review

- 1.1 [Consumer inventory](1.1.md) · 1.2 [Warehouse discrepancy](1.2.md) · 1.3 [Professional packing and travel](1.3.md) · 1.4 [Returning after a gap](1.4.md) · 1.5 [Game navigation](1.5.md)
- 1.6 [Fragile items](1.6.md) · 1.7 [Manual applicability](1.7.md) · 1.8 [Cable and charging evidence](1.8.md) · 1.9 [Competitor complaints](1.9.md) · 1.10 [Independent fact-checks](1.10.md)
- 11F [Engine fact-check](ENGINE-FACTS.md). Keep Three.js provisionally. The live room selects objects. The standalone bag demo accepts item clicks. The trip canvas receives empty callbacks. Matched images and custom ID tests do not establish native pointer behavior, real room speed or owner acceptance. See the [trip initialization](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/bag.js#L9-L13) and [standalone initialization](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/packing/app.js#L264-L267).
