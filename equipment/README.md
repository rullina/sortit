# W08 · Connected equipment and power

`trace` finds the signal path between devices. `impact(links, id)` lists the source and sink pairs that a pulled cable disconnects. `plan(batteries, chargers, hoursLeft)` assigns charging channels, longest job first. It is a schedule estimate, not an electrical safety check. A missing reading is planned as empty and stays marked unknown. An unknown charging time stays `unknown-time`.

`spares(links, items, id)` finds free cables with the same ends and names what is unknown about them. `levelNow` estimates a level while a thing charges.

Run `node --test 'equipment/*.test.js'`.
