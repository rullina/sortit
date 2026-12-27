# W03 · Dictation

`parse(text, { items, places })` turns a Russian phrase into proposals. Rule-based, offline, no model call. Audio is out of scope: any dictation tool that produces text can feed it.

Statuses: `ready` carries one event to offer to W02. `pending` lists candidates and names what to ask (`item`, `place`, `host`). `new`, `unknown`, `future`, `negated` and `find` never carry an event. The caller confirms only after a receipt.

`readNotes(text, ctx)` takes a long dictated text apart: sentences, loans, laundry, a trip, new and missing things. "Её" is the last thing named. `whenSaid` finds the time ("вчера вечером", "два часа назад", "[12.01, 18:05]"), which holds until another one is said. A part of the day is a rough hour.

Known limits: a small verb list, simple stemming, no quantities. `parse` alone ignores dates, the callers cut the time out first. Run `node --test 'capture/*.test.js'`.
