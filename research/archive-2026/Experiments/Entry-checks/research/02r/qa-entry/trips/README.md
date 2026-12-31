# Travel phrase confirmation

**Keep separate tracking of manual and suggested items. Hold the full phrase change.** On 15 targeted inputs, [06 candidate 06529b5](https://github.com/rullina/sortit/commit/06529b51a902b21ee9156737707745985664f925) matched 7 expectations and [PR7 b02ad84](https://github.com/rullina/sortit/tree/b02ad84e156ed08c2378ecfe03654754c925d2fa) matched 4. Four gains and one reversal under the panel’s stricter manual-time rule. Selected counterexamples cannot estimate user accuracy. Candidate links identify a local unpushed commit. Use the SHA in the local repository if unavailable online.

## Oracle and scope

The [form contract](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/README.md) and [R08, R12–13](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/docs/REQUIREMENTS.md) separate drafts, listed quantities and physical checks. The [panel](run.mjs) defines its stricter review criteria before execution.

- A future packing statement can propose a plan. Filling in the form alone must emit nothing. After explicit submission only a plan may appear, with no packed items or departure clearance.
- Exact times and durations have distinct units. A count modifying an object must never add nights. The object-count case scores only spurious overnight additions, leaving single-camera quantity support out of scope.
- Exclude negated kits. For alternatives, shared aliases and unknown kits, withhold submission until resolved. A generic validation block counts as safe withholding only.
- Keep explicit item omissions, departure edits and user quantities on refill unless explicitly replaced. Recalculate inferred quantities. A changed duration does not explicitly replace a manual quantity.

## Observations

| Cases | PR7 | Candidate |
|---|---|---|
| Future packing, explicit two-night stay | Both correct | Both correct |
| Unknown alias | No items, blocked | Same generic validation |
| Exclude overnight, correct two nights to zero | Retains socks, correction retains two nights | Both corrected |
| Uncheck head then correct duration | Restores head and socks | Both excluded |
| Set socks to four then refill same duration | Reverts to two | Keeps four |
| Set departure to 07:00 then refill without a time | Keeps 07:00 | Clears to null |
| Exclude shoot | Adds camera, head and stand | Same |
| Either shoot or sport, shared alias | Selects both kits in each case | Same |
| Tomorrow at 02:00, two night cameras | Both create two nights, two socks, 09:00 | Same. Marks clock case estimated |
| Two or four nights | Takes two | Same |
| Set socks to four then change duration to three nights | Reverts to three | Same |

The 06 phrase handoff explicitly defines reapplication as replacing time, nights and stops. With an unsaved manual 07:00, a refill that omits time clears it and reports unknown timing. PR7 keeps the field. The panel recommends keeping manual input or asking before replacement. This is a policy difference on a draft. No saved trip was lost. The JSON proposal timing is from a separate parser call. The submitted event and reopened trip show what reached the store.

No callback before submission in any run. Each revision accepted 14 synthetic plans across 15 isolated stores. After reopening each serialized in-memory log, all listed items remained missing, packed was empty and ready was false. The unknown alias produced no event. A manual submit on unchanged proposals exposes incorrect plans without demonstrating automatic writes.

## Reproduce and reverse

Use Node 24. Set `SORTIT_QA_SRC` to the root containing both seven-character revision directories with original repository paths. Under the shared Node seat run `node run.mjs` here. The runner emits one JSON document. Each verdict compares the reopened plan or blocked callback against its expected action, bag, items, nights, quantity overrides and departure. A missing quantity override means one. Two runs on Node 24.24.0 produced identical JSON.

The runner uses five [demo](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/demo.js) items, one bag, three reduced synthetic kits, no sightings and a fixed UTC clock. It invokes the original [PR7 form](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/views/trips.js#L110) and [candidate form](https://github.com/rullina/sortit/blob/06529b51a902b21ee9156737707745985664f925/web/views/trips.js#L110-L162) with synchronous hook and template substitutes. It checks callback payloads against the actual [store](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/store.js#L28-L33) and [trip check](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/trips/index.js#L81). Browser rendering, command routing, physical storage, concurrency and merged desk changes remain untested.

In the [parser](https://github.com/rullina/sortit/blob/06529b51a902b21ee9156737707745985664f925/capture/plan.js#L23-L63), parse clock phrases before durations, restrict nights to noun forms and retain exclusion and alternative boundaries. Require a choice for competing matches. In the form, track manual time and quantity separately from inferred values. Reverse the hold when corrected and blocked cases match, all previous gains remain, and the same controls pass through real browser submission and reload on the combined candidate.
