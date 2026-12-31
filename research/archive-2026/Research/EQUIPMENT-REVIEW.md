# Independent review | PR7 b02ad84

**Pass with limits.** Source review against gear.log, manual.log and fragility.log. No independent rerun, browser, external source or physical verification.

- **Bags.** web/bag.js:17–23 and packing/things.js:120–127 lose explicit fragility for a custom soft item and ignore overrides for catalogue matches. Camera defaults true (things.js:91), so its positive result cannot establish preservation. Cache risk remains unobserved (bag.js:33,43). The normal view can disclose missing sizes (74). Compare filters unresolved items before claiming all fit (86–94). A catalogue analogue can still supply dimensions.
- **Connections.** equipment/index.js:48–65 tests reachability and device pairs. A parallel power path can obscure lost video. web/views/wires.js:21,34 claims continuity and shows candidate capability, yet explicit replacement copies the original service. setups.js:51–56 also requires a click.
- **Charging.** equipment/index.js:73–90 and web/views/wires.js:39–42 allow approximate rows beneath an all-charged summary. Planner-only fits never reaches the channel editor (equipment/index.js:21, wires.js:54).
- **Care.** care/index.js:14,68–71 can retain model A tasks under B. web/views/order.js:25 displays only the model in that branch. A shared manual may be valid.

**Revise** if mixed known/unknown bags, changed services, elapsed estimates or unverified manuals yield any unqualified assurance. Retain valid twins, measured full readings and explicitly covered shared manuals.
