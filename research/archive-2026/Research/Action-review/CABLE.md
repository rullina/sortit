# For 07 and 10 | One record, two saved leads

**Open at 219fa7d.** assembly lines 62–75 accepts a one-letter legacy port as unspecified. Each missing step independently finds the first compatible link. Saved setup UI lines 37 and 49 count each on row and skip its prompt. No hardware was connected.

Save cam.out1 → pc.in1 and cam.out2 → pc.in2 as separate video links. Disconnect both. Record x from cam.a → pc.b with video. Repeat with saved steps reversed. Read equipment/old1 and equipment/old2 as the credited link IDs in step order.

| Live records | Observed | Gate |
|---|---|---|
| No cable | 0/2 | 0/2 |
| Only x | 2/2 from x twice | 0 confirmed, manual review |
| Only the first named match | 1/2 | 1/2 |
| Both named matches | 2/2 distinct | 2/2 distinct |
| Undo second named match | 1/2 | 1/2 |
| Wrong named ports or original power only | 0/2 | 0/2 |
| x first, then exact match for step 1 | x twice | Only step 1 confirmed |
| Exact match first, then x | Two credits | Only step 1 confirmed |
| Original lead with unspecified ends | Same original gets two credits | Never reuse one live link |

**Strongest objection.** Legacy records may describe a working setup without named ports. Keep them visible for manual confirmation. Their existence alone cannot identify which parallel socket is connected. [Apple](https://support.apple.com/en-sg/111750) documents different video capabilities across similar USB-C cables. That comparison addresses service capability. The one-to-one requirement follows from R04 and R07 and the two saved records.

**Reverse the hold** when unique assignment preserves exact matches regardless of either order, uncertainty stays actionable and all controls pass after reload and undo. Reopening must write nothing. The offline projection runs 60 cases over three pins, each repeated after a JSON round trip. Storage, event admission and browser prompts still need integration verification. The earlier 28-case log covers two of those pins. Do not add the totals.
