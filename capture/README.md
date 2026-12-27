# W03 · Dictation

`parse(text, { items, places })` turns a Russian phrase into proposals. Rule-based, offline, no model call. Audio is out of scope: any dictation tool that produces text can feed it.

Statuses: `ready` carries one event to offer to W02. `pending` lists candidates and names what to ask (`item`, `place`, `host`). `new`, `unknown`, `future`, `negated` and `find` never carry an event. The caller confirms only after a receipt.

Known limits: a small verb list, simple stemming, no pronouns across phrases, no quantities, no dates. "Вчера" is ignored, so the report is stamped with the moment it was typed. Run `node --test 'capture/*.test.js'`.
