# W09 · Order, cleaning and service

- `nextZone` names one zone to check after a break, weighted by critical, old and coarse reports.
- `dueTasks` never accumulates missed repetitions. `session` fits tasks into available minutes.
- `homeHints` offers another home after three equal reports. It never edits a home.
- `service` prescribes nothing until model and manual are known.

Intervals come from the owner or a manual, this module has no defaults. Run `node --test 'care/*.test.js'`.
