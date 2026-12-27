# W01 · The site

One page over one append-only log. Five tabs share the same home: Квартира, Вещи, Сборы, Провода, Порядок. The interface is Russian and made for a desktop browser.

```sh
python3 -m http.server 8123          # from the repository root
open http://localhost:8123/web/
```

No build, no install, no account. Preact, htm, Three.js and Manrope are vendored with their licenses.

## How it fits together

- `store.js` keeps the log in localStorage, merges other tabs and exports a backup. Every action is an event, undo is an event too.
- `inventory`, `trips`, `equipment` and `care` turn the log into answers. `capture` turns a Russian phrase into a proposal. It writes only when one thing and one place fit. A thing it does not know is offered as new. The same module reads a pasted list, one thing per line, and shows what it understood before adding.
- `stage.js` holds the [3D home](../scene/README.md). Views say which rooms have work, and only those are lit. Without WebGL the same data shows on a flat plan.
- `views/arrange.js` is where the furniture is put as it really stands. The layout file is only the start. `scene/variants.js` keeps named variants of furniture and finish. They are only drawn, and can be compared side by side as pictures.
- `views/shoot.js` plans a shoot at home: a person, a camera, up to four lights and the picture through the lens. A saved plan is a `shoot.*` event and moves nothing. Things are written down as brought only by their own button.
- `capture/plan.js` reads a trip told in one phrase: date, nights, stops, kits. The form shows what was understood before anything is saved.
- `views/round.js` walks shelf by shelf through the home to write down real things. It stops and continues anywhere: progress is the `zone.checked` events.
- `views/loans.js` keeps what is with other people and what belongs to them. A person is a place of type `person`, a borrowed thing has an `owner`, both may have `due`.
- `views/trips.js` also has the quick way out: «Выхожу» opens a short trip from the set `daily`. When a needed thing is lent, away or lost, the trip offers what can go instead.
- `views/notes.js` takes a text dictated elsewhere and pasted here. Every line shows what was understood and can be changed or left out before anything is written.
- `views/prepare.js` shows the way to the door by the clock: charging, laundry, cables, collecting, the last round, and trips that want the same thing or bag. The rules are in `trips/prepare.js`, all times are estimates.
- `views/dress.js` answers what to put on. `care/outfits.js` keeps outfits, says which are clean and at hand, and offers another thing of the same kind. In the evening each thing goes back or to the wash. Of a counted thing, such as socks, only one becomes worn.
- `guess.js` reads a picture, a section, cloth and a colour from the name of a new thing, and names a sample thing of similar size. The bag uses that size only until the real one is written down, and says so.
- `views/after.js` has the look around before leaving a stop, a welcome after a pause of five days, and the question about a trip whose time has passed. The rules are in `trips/after.js`. Silence is never read as an answer.
- `views/supplies.js` is the list to buy. `care/supplies.js` reads the amounts of a thing from the log, estimates when it runs out from the pace of use, and hears phrases such as «кончились салфетки».
- `care/clothes.js` keeps clean, worn and washing apart from where a thing lies. `care/howto.js` holds ready chores with a technique and its source.
- `views/setups.js` lays a cable straight or along the walls, estimates the length and what lies where people walk, and remembers setups. A trip that takes a connected device away writes the cables down as pulled out, and at home the same setup is put together step by step.
- `labels.js` prints labels as a PDF in real size: a flag for each end of a cable, a tag for a cabinet, a shelf or a box.
- `journal.js` tells the log in words. Picking an entry draws the home as it was then: the log up to that time is projected again, later corrections included. A statement about a moment can be taken back there at any time.
- `photos.js` keeps photos of things in IndexedDB of this browser. They are never uploaded. A backup file holds them, the copy as text does not.
- `files.js` hands over the backup and the picture of the home.
- `bag.js` asks `packing/solver.js` for a layout in a worker. A layout is a suggestion and never a "packed" mark. It also compares the trip against every bag.
- `bags.js` puts the measured size of a bag over a typical one of its kind, and says how heavy the bag gets and where the weight sits. Without a size the typical one is used, and the page says so.
- `cloud.js` keeps a second copy when the page is opened as a private Claude artifact. Elsewhere it does nothing. A lost connection is retried every 30 seconds, and a clean start cut off halfway is finished at the next opening. The records replaced last stay in the browser and can be taken back from the menu.

## Your own home

The example home is invented. A real one stays outside Git: put a file at `web/home/home.json` (ignored) and open `?home=home/home.json`, or load it in the menu. To collect a static copy with a real home, use `node web/pack.mjs OUT home.json` with an empty OUT outside the checkout.

## Checks

```sh
node --test '{inventory,trips,capture,equipment,care,scene,web}/*.test.js'
node web/check.cjs                                  # all 22, Playwright Chromium, SwiftShader, two workers
node web/check.cjs --channel chrome --gpu --serial --progress
node web/check.cjs --case "without 3D the plan still answers"
```

Run from the repository root with `playwright` available to Node. If using a shared installation, set `NODE_PATH` to the directory containing `playwright`. Select installed Chrome or Edge with `--channel chrome` or `--channel msedge`. The browser must support sandboxed launch. Set `SHOTS` to a separate directory for screenshots.

`--gpu` removes forced software flags. Check the reported WebGL2 renderer family for fallback or masking. `--serial` runs one scenario at a time. `--progress` shows navigation, response errors, tab readiness and renderer. Contexts allow requests only to the temporary loopback origin.

`--case` takes an exact scenario name. A positional substring still selects matching names. Empty or unmatched selections fail. Only a `FULL` run with 22 passes and exit 0 covers the suite. Assertion totals count executed checks, including one browser error check per completed scenario. Run `node --test web/check.test.js` for the harness alone, without a browser.

## Known limits

Item sizes, charge times and the example things are invented. The camera path was checked with software rendering only, so speed on a real graphics card is unmeasured. A weak card is noticed and gets lighter graphics by itself, the menu has a switch. One person, one log: two devices merge by event ID, and the later report wins.
