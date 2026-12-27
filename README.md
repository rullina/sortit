# sortit

Organize a physical room, find items, pack for a trip and bring everything back. Explore the same space as a desktop 3D scene. Keep real observations separate from design experiments.

**Current scope** — a working desktop site over an invented home, plus the illustrated research study. Records stay in the browser. No live voice ingestion, scheduled reminders or production backend.

## The site

```sh
python3 -m http.server 8123
```

Open `http://localhost:8123/web/`. Find a thing in the 3D home, pack a trip, check it again before the way back, see what a cable feeds and put one place in order. [How it works, checks and limits](web/README.md).

## Interactive packing study

Download the checkout and open [the illustrated field notes](packing/transport/report.html) in a desktop browser. Collect a sample kit, inspect the case and scrub through a turnover. The [planner](packing/transport/README.md) ranks sampled layouts after loose items settle. The [three-shape prototype](packing/README.md) uses a separate solver. Continue from [open experiments and checks](packing/transport/NEXT.md).

## Parallel work

Use the [nine development workstreams](docs/WORKSTREAMS.md) for ownership, first tasks and integration checks. The [sorting lab](research/sorting/README.md) can continue independently. Start with the [synthetic example](contracts/v1/room-trip.json).

```sh
python3 contracts/v1/check.py
python3 research/sorting/compare.py
```

These examples require Python 3.10+ and the standard library. They check the scenario and a storage model, not a deployed product.

## Resume here

1. [Owner requirements R01–R17](docs/REQUIREMENTS.md) preserve the decisions made in the conversation.
2. [Checkpoint and acceptance cases](docs/CONTINUE.md) describe what exists, what remains uncertain and how to resume after context loss.
3. [Research](docs/RESEARCH.md) links evidence, design choices, objections and transfer limits. [Source index](study/links.json) resolves citations in the study.
4. [Household field study](docs/FIELDWORK.md) defines a proposed comparison before measuring results.

## Reproduce the Russian desktop report

From the repository root, with Python 3, curl, Node.js and Blender 4.3 on PATH:

```sh
python3 study/build.py
node study/verify.cjs
```

Open the resulting `study/Sortit.html` locally in a desktop browser. No server or account is required. The first build fetches the public files listed in [assets.json](study/assets.json). It checks SHA-256 against [pins.json](study/pins.json) before running the pinned Three.js dependency. Cache verified files under study/cache for subsequent offline builds. If an upstream illustration changes, review its origin and contents before updating a digest. Regenerate hero.png after changes to room geometry. Blender versions and rendering hardware may produce different pixels.

Optional browser checks require Python Playwright and Chromium. Run `python3 study/check_desktop.py`. Checks use offline document content with and without WebGL and cover the critical interactive paths. See [packing.js](study/packing.js) for the finite slot example. The solver does not certify real fit, safety or global optimality for soft bags.

The HTML includes the original Three.js MIT and Manrope OFL notices. Product illustrations and diagrams are referenced from their publishers for comparative review. The repository contains references and code, not a redistribution license. Review permissions before public distribution.

## Data boundary

Keep real scans, private media, personal documents, credentials, inventory and backup files outside this checkout. The site keeps its log in the browser and offers a backup file. `web/home/` is ignored for a private layout. The proposed local service and SQLite store have not been deployed. The study demo resets on reload.
