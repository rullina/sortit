# Sortit workstreams

**First joint outcome.** Find the detachable head at the known location, pack it independently of the stand and catch it again before leaving the venue. The room, inventory and trip list must agree. The study remains a reference. The product is not yet deployed.

These are work boundaries and ready-to-pick assignments. No workers, automated jobs or personal data sources are attached. Start with the [requirements](REQUIREMENTS.md). Desktop only. Use the [language split](../AGENTS.md#language--mixed) by subject. The proposed Three.js and Blender pipeline can be tested with a box substitute. Each stream can start without selecting the final frontend or backend stack.

## Resume

- Verify the checkout, local changes, assignments, open branches and PRs for the affected paths. Use the latest relevant [checkpoint](CONTINUE.md), workstream row and any later decision or release hold on the target branch. Check mismatches against files and test evidence. Look up earlier entries only to resolve a dependency, conflict or history question. Checkpoints and example tasks grant no new work, workers or release.
- For design and implementation, use [research](RESEARCH.md), the [pilot](FIELDWORK.md) and applicable study sources. Check primary documents, scientific studies and specialist discussions broadly before deciding. Cross-check anecdotes. Distinguish facts, proposals and owner decisions. Reuse applicable evidence, revisit gaps and changes. No scheduled research.
- Across context compression preserve an explicit handoff with goal, scope and limits, branch and commit, local changes, evidence and gaps, next action and acceptance check. Link supporting records. Keep the latest handoff separate from the research history. No private records or automatic sends.

## Independent development

Each row owns only its path, including its tests and a local README. These are reserved locations for future modules. Start with the named example from the [shared fixture](../contracts/v1/room-trip.json). Use synthetic data until real collection is authorized. Every first task can run against this file without another implementation.

| ID and scope | Exclusive path | First task and acceptance check | Output and consumer |
|---|---|---|---|
| W01 Desktop interface · R01–03 | `web/` | Show search, the selected item and missing essentials. Navigate by keyboard. With 3D unavailable, obs2 still displays “Шкаф 01” without shelf 03. | Selection by stable ID to W04. W01 composes domain views, without writing inventory tables. |
| W02 Inventory and storage · R04, R06–08 | `inventory/` | Replay events into current locations. Deliver obs2 twice. One record, focus cab, historical shelf retained. Reject a containment cycle. | Single authority for accepted observations, current containment and receipts. W01, W04, W06, W08 and W09 read projections. |
| W03 Dictation and photos · R03, R06–07, R11 | `capture/` | Parse the Russian sample into an observation proposal. Two plausible cables yield pending, no write. Distinguish future intent. A phone message is an input, not a mobile build. | Proposals to W02. Model candidates with evidence to W05. Never claim a save without a receipt. |
| W04 3D engine and interaction · R01, R03, R14–15 | `scene/` | [W04-01 · Compare browser engines with the owner](W04-ENGINE.md). Choice open. After selection, build a freely navigable room with cabinet and pocket focus and reversible layout previews. | Embeddable viewer for W01. Render W05 assets and W07 placements without solving them. |
| W05 Blender and assets · R11, R15 | `assets3d/` | Export a synthetic head at known scale, with pivot, license and source. Round-trip dimensions from the example in mm through a meter-based GLB. Record discrepancies. | Visual manifests to W04. Independently measured protected dimensions to W07. Never infer safety margins from a mesh. |
| W06 Kits, trips and returns · R02, R08, R12–13 | `trips/` | Return missing head after obs3 and obs5. Clear it only with obs4 and obs6 respectively. Freeze actual outbound IDs. Clothing, purchases, consumption and loans are follow-ups. | Required IDs, open exceptions and check results to W01. Packing requests to W07. Own trip readiness. |
| W07 Packing and transport · R14 | `packing/` | Check the protected envelope, not the proxy. Pass the 100 mm opening and reject 70 mm under fixed orientation. Distinguish untried rotations and solver timeouts from impossibility. | Proposed pocket, position, rotation, sequence and failed constraints to W04 and W06. No automatic “packed”. |
| W08 Connected equipment and power · R09–10 | `equipment/` | Trace camera → capture → computer. Removing c02 breaks the path. A missing charge reading stays unknown. Evaluate charger channels and time windows separately. | Connection impact and readiness evidence to W01 and W06. Charging is not packing. |
| W09 Order, cleaning and service · R07, R16 | `care/` | Produce one current zone check after a lapse. Unknown treadmill model produces identification only. No lubrication without the applicable manual. | Due actions and suggested homes to W01. W02 records only confirmed moves. |

## Independent research

**S · [Household sorting lab](../research/sorting/README.md)** owns `research/sorting/`. R01, R07, R16–17. Start with S01, then test S02–S06 where evidence can change a decision. Keep negative results. Give the affected stream the conditions, baseline, counterexample, rule candidate and reversal test. W09 can test placement advice, W02 data precision, W06 part checks. The lab cannot write product state or move items. Development can proceed with explicit user choices while evidence accumulates.

## Shared boundary and handoff

Integration is a rotating responsibility. One change at a time owns the root README, cross-stream docs, contracts, build configuration, dependency lockfiles, CI and end-to-end tests. W01 owns the visual shell, not those files. Keep the existing `study/` reproducible. Import ideas through a local adapter or fixture instead of editing a shared demo from several branches.

- **Claim before work.** Pick one row and a small acceptance case. Check open branches and PRs for that path. Publish a branch such as `w06/stand-return` from current main and describe scope in its draft PR. If already claimed, choose an untouched row or coordinate the split. Keep one writer per area. No need for nine simultaneous workers.
- **Develop against examples.** Read the shared fixture as immutable input. Consumers can use a local fake. Providers test their output against the same case. Missing fields remain unknown. Treat the fixture as examples, not a complete production API. A module may own local data structures but cannot import another module's internal files or database tables.
- **Change a boundary separately.** The requester proposes a minimal input, expected output, one failure case and affected consumers. Integration publishes an additive version first. For a breaking change, keep v1 and v2 side by side until named consumers pass v2. Continue unaffected work on v1.
- **Return evidence.** Include the owned path, fixture version, run command, results, known limits and any open boundary question. Run local tests and the fixture check. Integrate independent modules in any order behind test substitutes. Switch to a real provider only after replaying its example. If it breaks the joint scenario, restore the substitute and isolate the change.

The design borrows independent service boundaries from [Team Topologies](https://teamtopologies.com/key-concepts), examples verified on each side from [Pact](https://docs.pact.io/getting_started/how_pact_works) and small isolated changes from [GitHub flow](https://docs.github.com/en/get-started/using-github/github-flow). These are engineering references. No Pact installation is required.

## Integration order

1. Run `python3 contracts/v1/check.py` (Python 3.10+) to check fixture coherence. ID fields are opaque. Follow file order in this example. A new observation replaces the exact location. A leg only credits its own checks. The focus is last known, never proof of presence.
2. Prioritize W02, W06 and W01. With only three available workers these produce the first useful collection and return flow. W03 and W04 can independently replace preset input and a static map. W05, W07, W08 and W09 have separate entry points. Research never gates a release by itself.
3. Joint gate: after obs2 the UI and scene agree on cabinet only. After obs3 the stand alone cannot close the check. After obs4 outbound is clear. After obs5 the previous check is stale for the return leg. After obs6 return is clear. Reloading stored history preserves both legs. A simulated layout or packing plan never acknowledges a real move.
4. Keep [field measurements](FIELDWORK.md) separate from fixture tests. Success on synthetic data cannot establish usefulness, room accuracy, real fit or electrical safety. No product release is implied by passing the study checks.
