# Command to trip credit

**Hold automatic writes from ambiguous input.** The real command, report and storage callbacks on all five snapshots let a hedge make an incomplete trip ready. The preview showed the same head and bag as a definite report. No trip or acquisition choice intervened.

## Criteria

Before replay, require an independent check of the head on each leg. Start with the stand checked and head last seen on shelf 03. On return, both units actually left and the head has a new shelf sighting. These are synthetic adaptations of [v1](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/contracts/v1/room-trip.json) applying [R06–08 and R12–13](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/docs/REQUIREMENTS.md). Requiring explicit review for an unknown quantity is a proposed safeguard.

| Case | Required on reopen | 06 c9f95a3, de4fa00, 4a951b3 | 10.2 62a0687, 814d21d |
|---|---|---|---|
| Definite head in bag, each leg | Check head once, ready | Pass | Pass |
| Hedge, each leg | No write, head missing | Packed, ready | Packed, ready |
| Hedge, outbound Save follow-up | Same hold as submit | Packed, ready | Packed, ready |
| Hedge, Escape | No attempt, head missing | Pass | Pass |
| Absent shelf 06 | No substitute or sighting | New sighting on 03 | New sighting on 03 |
| Definite, shared bag | Sighting only, neither trip credited | Pass | A packed and ready, B missing |
| Three umbrellas absent from inventory, return | Review quantity and identity before any write | One new ID, packed, bought | Same |
| Released writer, definite | Refuse delayed write | No writer lock | Refused |

**27 holds in 47 cases.** The first three snapshots produced 16 holds in 28 cases. The 4a951b3 and 814d21d replays added 11 in 19, with the same results as their respective predecessors. Save was tested on the outbound hedge only. The absent shelf preview named cabinet 01 and shelf 03. A fresh false observation survived even though the prior shelf already matched. The new-item preview retained three in the label. Its accepted batch was `trip.gain`, `item.add`, `packed`. The count and acquisition method were absent. Reopened state inferred `how: bought` and credited one ID. The head remained missing. The appearance dictionary recognizes the umbrella type. No purchase transaction or visible purchase label was established.

## Cause and reversal

1. **05** should check doubt and exact numeric destinations before either write handler. Ask for confirmation or a valid shelf. Retest both submit and Save with zero writes on doubt or unmatched shelf, preserving a definite one-bag report on both legs.
2. **05 and 06** should separate quantity review, inclusion in the trip and acquisition method. A location report alone cannot establish purchase. Cancel must append nothing. Explicitly confirmed quantity three should survive reopen, with no purchase claim unless provided.
3. **10.2** should preserve the 06 shared-bag check on the final assembly. One generic sighting must change inventory only. Recheck current and released writers. The writer lock refused a delayed submission with `writer-unavailable` but left current submissions unrestricted.

## Reproduction and limits

Use Node 24 and set `SORTIT_QA_SRC` to the absolute snapshot directory containing `pins.json`. Run [node run.mjs](run.mjs) under the shared seat.

```powershell
$mutex = [Threading.Mutex]::new($false, 'Local\Sortit02RQAEntry')
if ($mutex.WaitOne(60000)) { try { node run.mjs } finally { $mutex.ReleaseMutex() } }
```

Each case initializes a fresh writable synthetic store, issues real fixture events, calls Site, takes its provider and uses its default active trip. It invokes the bound Command input, rerenders and calls submit, Save or Escape. Input alone wrote nothing. Forwarding wrappers record callback attempts and store receipts. The test compares raw JSON events with the live log and checks projections again after reopening. Stable output replaces generated item IDs only after verification. Each independent panel receipt matched the full serial rerun.

The test uses Node UI hooks, template bindings, a memory string, deterministic receipt times and a simulated lock grant. Startup, browser effects, focus, actual keys, network, unrelated views, competing tabs and disk durability are outside scope. Preview fields are template values, including some attributes. The [credit panel](../credit/README.md) independently found the same overlapping 06 outcomes using separate replays. This runner reads no recorded traces and uses no candidate overlays.

## Pinned sources

Local Git links identify exact commits, including unpublished work. Snapshot text matched Git after CRLF normalization. The [02R vocabulary](https://github.com/rullina/sortit/blob/3c266be447fc49b695686cb14b2043a812769adb/research/02r/08-intent/lexicon.json) supplies the hedge and replaces the cabinet in v1 obs2 with a bag. All five share this [command](https://github.com/rullina/sortit/blob/c9f95a3a2bd7a25683000bce150678f6b7ce6336/web/command.js#L29-L61) and [parser](https://github.com/rullina/sortit/blob/c9f95a3a2bd7a25683000bce150678f6b7ce6336/capture/index.js#L111-L166).

- 06 c9f95a3 [Site](https://github.com/rullina/sortit/blob/c9f95a3a2bd7a25683000bce150678f6b7ce6336/web/app.js#L45-L62), [bag gate](https://github.com/rullina/sortit/blob/c9f95a3a2bd7a25683000bce150678f6b7ce6336/web/trip-report.js), [gain default](https://github.com/rullina/sortit/blob/c9f95a3a2bd7a25683000bce150678f6b7ce6336/trips/index.js#L98-L101).
- 06 de4fa00 [Site](https://github.com/rullina/sortit/blob/de4fa00e3f58e8c26f82bc34767b94d46fc408ed/web/app.js#L45-L62), [gain default](https://github.com/rullina/sortit/blob/de4fa00e3f58e8c26f82bc34767b94d46fc408ed/trips/index.js#L104-L106), [check](https://github.com/rullina/sortit/blob/de4fa00e3f58e8c26f82bc34767b94d46fc408ed/trips/index.js#L228-L242).
- 10.2 62a0687 [Site and inline conversion](https://github.com/rullina/sortit/blob/62a06870c0c08d5841e98b02e1d8d649c148a881/web/app.js#L64-L91), [gain default](https://github.com/rullina/sortit/blob/62a06870c0c08d5841e98b02e1d8d649c148a881/trips/index.js#L28), [writer guard](https://github.com/rullina/sortit/blob/62a06870c0c08d5841e98b02e1d8d649c148a881/web/store.js#L225-L266).
- 06 4a951b3 [fresh report](https://github.com/rullina/sortit/blob/4a951b3312366b75bed77e9c175593ed24702962/web/app.js#L58-L68) and [bag gate](https://github.com/rullina/sortit/blob/4a951b3312366b75bed77e9c175593ed24702962/web/trip-report.js#L10-L25). A current undated report still passes the fresh-state check.
- 10.2 814d21d [inline report](https://github.com/rullina/sortit/blob/814d21da03540d65eb44ef5daa3eefd5fd6186b4/web/app.js). Tested source with active and released writers. No generated HTML or embedded assets executed.
