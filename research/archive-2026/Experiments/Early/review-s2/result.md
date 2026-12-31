# Sortit foundation | The first three things on arrival

Let the traveller preview what easier access costs before changing their pack. Keep the two measures separate so they can decide whether one fewer step is worth the space.

## A dark cabin

The traveller needs **a headlamp to find the lock, the cabin key to get inside, then a fleece to stay warm**. Both best plans put those items in that order from the opening. The choice is whether to strap the fleece into a tight roll.

| Goal | Fleece | Free space | Extra steps on arrival |
|---|---|---:|---:|
| Maximize remaining space | Strapped | 1 of 10 units | 1 to undo the strap |
| Make the first three items ready to use | Loose | 0 of 10 units | 0 |

If the traveller needs room for a one-unit food parcel, keep the roll. If the parcel is already at the cabin, they can leave the fleece loose and put it on immediately.

## Reversible interaction

1. The traveller names the first three items in order and can reserve space for later.
2. **Preview arrival** leaves the current plan intact. For the compact plan with no reservation, the proposal reads “Leave the fleece loose. Skip unstrapping it at the cabin. This uses your last free unit.”
3. **Cancel** discards the proposal. **Apply** saves the previous order and strap state, then commits both changes together. **Undo** restores that exact plan, including any custom order.
4. With one unit reserved, keep the best compact plan and explain why the fleece stays strapped. If no plan meets the reservation, preserve the current pack and report the shortfall. Never drop an item to improve the score.

## Evidence and limits

An offline Python check enumerated all **12 synthetic plans** using the same contents. The bag holds 10 units. Other gear stays underneath and uses 5. The lamp and key use 1 each. The fleece uses 2 strapped or 3 loose.

For each of six orders and two strap states, the check simulated taking items from the opening in the requested sequence. Each item lifted early counts once and stays available. Releasing the strap adds one step. Ordinary retrieval is common to both plans and excluded. Reversing the loose order costs two early lifts to reach the lamp.

Space first maximizes free units, then minimizes extra steps. Arrival first reverses those priorities. Each winner was unique. The simulation also checked that preview preserved all 12 starting plans, undo restored all 11 changed plans, and reserving two units left every plan untouched. The best compact plan stayed unchanged with one unit reserved.

These are illustrative costs and a simulated undo history. Traveller preferences and in-game behavior remain untested. The proposal assumes candidate plans are supplied separately and specifies no geometry or visual design.
