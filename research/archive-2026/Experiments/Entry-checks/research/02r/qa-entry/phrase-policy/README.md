# Proposal check

Use the unchanged 40 [02.8 examples](https://github.com/rullina/sortit/blob/3c266be447fc49b695686cb14b2043a812769adb/research/02r/08-intent/cases.mjs) and six additional ambiguity probes. Apply the same date stripping, length limit and all-rows-ready rule to [PR7](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/capture/index.js) and [05](https://github.com/rullina/sortit/blob/f621495e8b7dd416f0424ffff194c1555ec4353b/capture/index.js). Compare the [isolated trial](https://github.com/rullina/sortit/blob/3c266be447fc49b695686cb14b2043a812769adb/research/02r/08-intent/intent.mjs) separately.

| Original 40 | Exact assertions out of 13 | Offers on 27 review cases |
| --- | ---: | ---: |
| PR7 b02ad84 | 13 | 15 |
| 05 f621495 | 13 | 14 |
| Trial 3c266be | 11 | 0 |

The candidate fixes the negative-scope case. Review covers dated and bulk statements by design. Its 14 offers cannot be counted as 14 product defects or as executed moves. The stricter trial misses a shared verb and the word meaning now.

Of six extras, all three held an ambiguous repeated shelf number and accepted the same number under an explicit second parent. Both product parsers offered a bag on doubt and shelf 03 for three underspecified or conflicting targets. Only the trial withheld all four.

Retain exact parsing of supported phrases. Require a compatible shelf number on the requested path and withhold doubtful clauses before building a write. Reverse the hold when the four negatives produce no precise move and both controls survive through [Command](../command/README.md) and [Notes](../notes/README.md). Use the trial as a source of tests. Its vocabulary is intentionally narrow.
