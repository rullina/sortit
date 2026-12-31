# Sortit | Household action review addendum

27 December 2026 · Desktop · Independent CPU checks on synthetic records. This addendum replaces the earlier recommendations wherever newer pins are named. It does not rank designs.

**07 and 10 — Hold saved setup completion.** At 219fa7d a single live video cable with unspecified sockets still satisfies both saved pairs. Changing the order of live links changes which cable gets credit. Named connections, conflicting service and undo now behave correctly in this fixture. 435eff6 is a separate direct-swap change. Neither pin resolves the anonymous pair. [Exact replay and release test](CABLE.md) · [Apple comparison](https://support.apple.com/en-sg/111750)

**03, 03D, 05 and 05U — Test the shelf write before accepting the light.** An unsuccessful cabinet search dims G01. Adding only a notebook at its previous shelf writes an unrequested G01 sighting and completes the zone. Even 1aaf600 plus the new 906e2d5 selection logic then returns an exact shelf marker. In the same replay ce08a68 saves just the notebook. G01 stays disputed until confirmed. Keep the partial-save path for the combined keyboard test. [Ten interactions and reversal](INTERACTIONS.md) · [Microsoft discrepancy review](https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/cycle-counting)

**05 — Keep quick entry.** At 4a9a1fc the cabinet row still looks identical after a failed search. Its new-item handler still infers home from place. Label the old lead as history, keep an empty result distinct, and leave usual home unset without explicit evidence. Retain existing home on moves. Command source lines 68, 87, 93 and 104 · [W3C search example](https://www.w3.org/WAI/WCAG22/working-examples/aria-role-status-searchresults/)

**Superseded.** The Camera X3 error at 9253775 was corrected for the tested known model at b616e42. The newer 39851b8 replay returned no default events and exactly one sighting after explicit ID and place selection. Earlier handler evidence includes undo. The prior ring concern now has 906e2d5 results of 42/51 on stock and 51/51 with 1aaf600 using a stub renderer. No combined browser result is claimed.

**06 and 06L — Keep choice available.** Of 280 saved rows, 96 were candidates and 43 of those declared nested contents. The lab viewer already disclaims actual fit and now warns about fragile support. Compare its present count with “Exterior only · 2 inner positions unchecked” on the nested case. Retain current wording if equally accurate and no slower on first reading. A timeout cannot exclude another arrangement. The separate 0dec8b3 product distinguishes estimates and incomplete plans. No new solver trial. [UK guidance](https://analysisfunction.civilservice.gov.uk/policy-store/communicating-quality-uncertainty-and-change/)

## Offline use

Read this folder directly. Run `node checks/replay.mjs` from its root with Node 24. The recorded output includes expected failures. Successful reproduction does not clear them. [Sources, scope and checks](SOURCES.md) · Pinned source index. No install, Git checkout, browser, network or private data needed.

