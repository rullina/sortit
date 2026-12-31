# W09 · Order, cleaning and service

- `nextZone` names one zone to check after a break, weighted by critical, old and coarse reports.
- `dueTasks` never accumulates missed repetitions. `session` fits tasks into available minutes.
- `homeHints` offers another home after three equal reports. It never edits a home.
- `service` prescribes nothing until model and manual are known.

- `clothes.js` records clean, worn and washing (`cloth.set`). Silence means unknown.
- `outfits.js` keeps clothes worn together (`outfit.save`, `outfit.worn`). `choice` puts ready ones first, longest unworn on top.
- `supplies.js` follows things that run out. The amount is the ordinary `count`, `supply.min` says when to buy.
- `howto.js` offers ready chores. Their intervals are starting points to edit, each names its source or says there is none.

`index.js` has no default intervals: they come from the owner, a manual or a chosen ready chore. Run `node --test 'care/*.test.js'`.
