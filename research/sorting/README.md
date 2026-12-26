# Household sorting research

**Decision S01.** Measure which things are picked up together and which return together before suggesting a permanent home. Preserve one home per physical item. Give it as many searchable kit memberships as needed. Do not move real items from a model prediction.

## What we learned from the first experiment

Two people can use every item equally often and need opposite layouts. Picking and returning matter separately. This is a reproducible counterexample to frequency-only placement under a specific model, not a household effect estimate.

Six cased accessories fit three equal trays, two slots each. All assignments are safe by assumption. Sort by type (receiver + recorder, USB cable + audio cable, head + plate) or by activity (receiver + audio cable, recorder + USB cable, head + plate). Each batch starts and ends with all trays closed. Pay one opening per distinct tray per batch. For each row, every item leaves ten times and returns ten times. A return batch can differ from an outbound batch after all items are out. Each row covers ten rounds, not ten individual openings.

| Demand when taking / returning | By type | By activity | Minimum across 15 layouts | Layouts at minimum |
|---|---:|---:|---:|---:|
| Separate task pairs / same pairs | 100 | 60 | 60 | 1 |
| Separate type pairs / same pairs | 60 | 100 | 60 | 1 |
| Separate task pairs / separate type pairs | 80 | 80 | 80 | 2 |
| All six together / all six together | 60 | 60 | 60 | 15 |

Run `python3 research/sorting/compare.py` from the repository root. The script enumerates 6! / (2³ × 3!) = 15 ways to split the items, checks 11 demand mixtures and cross-checks all 63 nonempty batches per layout. A task round costs 10 openings by type and 6 by kit. Reverse those costs for a type round. For k task rounds among ten with the same grouping on both legs, the difference is 8k − 40. The tie at five follows from symmetric costs here. It is not a universal threshold. Open trays, unequal walking distances, shared cables, charging, setup time or missed updates can reverse the result. A 40% reduction in openings does not imply a 40% reduction in time.

**Design consequence.** A flat count of uses cannot identify the better policy here. For the pilot, record batch membership on each leg when naturally available from a kit list. Preserve unknown membership when dictation is partial. Never ask the owner to reconstruct a missed day for analytics. At equal benefit keep the existing layout. Never treat a detached head as present because its usual partner is present.

## Where the hypothesis comes from

- [Bartholdi & Hackman, Warehouse & Distribution Science, §9.3, pp. 147–149](https://www.warehouse-science.com/book/editions/wh-sci-0.98.1.pdf). Joint demand can shorten small picks, with little benefit when most of the route is already visited. Our extension is to vary the return batch independently.
- [Kirsh, The Intelligent Use of Space](https://adrenaline.ucsd.edu/kirsh/Articles/Space/AIJ1.html). Spatial arrangements can reduce choice and perception costs. Count searches and forgotten parts separately from tray visits.
- [Epstein et al., A Lived Informatics Model](https://pmc.ncbi.nlm.nih.gov/articles/PMC12435389/) and [Chiu & Gilbert](https://doi.org/10.1177/17470218231199977). Lapses and effort matter. Test graceful recovery and the extra reporting burden. These papers concern other tasks.
- [Logistics Cluster, Monitoring and Counting](https://log.logcluster.org/en/monitoring-and-counting). Verify observed contents independently before comparing with a list. See the [broader review](../../docs/RESEARCH.md) and [pilot](../../docs/FIELDWORK.md).

## Next decisions

| Study | Change one factor | Check for harm or reversal |
|---|---|---|
| S02 · Transfer S01 | Compare type and kit trays with the same six harmless substitutes. Alternate ABBA then BAAB across repeat sessions. Reverse the return grouping in a second block. | Time collection and return separately. Record openings, missing parts, reporting seconds and setup once. Keep the current arrangement if it wins, ties or a critical part is missed. |
| S03 · Sorting depth | Compare cabinet-only versus exact shelf on every move. Include a later search, relocation and a skipped week. | Retain optional precision unless the search time saved exceeds extra logging and repair time. Never infer a shelf from silence. |
| S04 · Recurring pile | Compare a direct return hook and one capped tray at the same work surface. | Count overflow outside the tray, oldest age, total reset time and retrieval failures. Reject a smaller visible pile that merely changes location. |
| S05 · Rare parts | Compare a dedicated labeled slot with storing a loose head in a shared pouch. | Inject a deliberate detachment in a rehearsal. A single false ready blocks that release rule. |
| S06 · Shared accessory | Compare storing a common cable with one kit versus a neutral dock. | Alternate two activities needing the same cable. Count interruptions, removals of active connections and impossible double assignments. |

Keep one folder per further experiment under this directory. Report the question, source, baseline, counterexample, synthetic or field evidence, unknowns, scope, reversal condition and the smallest proposed rule. Keep raw personal logs outside Git. Hand a candidate to the owning stream with an example and a failing case. A simulation can rule out a universal claim. Adopt a physical recommendation only after a relevant check with the owner. Stop a thread when another source would not change the decision, evidence is missing, or a small trial is cheaper. Reopen for contrary evidence. No automatic schedule or unattended study is running.
