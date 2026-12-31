# Sortit

Квартира в 3D, учёт вещей и сборы в поездку. Вещи можно привязать к комнате или коробке, записать цену и дату покупки, разбить набор на части и проверить, поместится ли он на полке.

![План квартиры днём](docs/screens/home.png)

## Запуск на компьютере

Установите Node.js 24. В корне репозитория соберите приложение в новую папку за пределами репозитория и запустите сервер.

```sh
node ledger/build.mjs ../Sortit-App
node ../Sortit-App/ledger/server.mjs
```

Откройте [Sortit на этом компьютере](http://127.0.0.1:18741/). В Windows после сборки можно запускать `Sortit-App\ledger\start.cmd`. Если папка с таким именем уже существует, для новой сборки выберите другое имя.

- **Квартира** открывается днём. Переключитесь на текущее время, измените час или нажмите «На улицу». Геометрия восстановлена по плану и фотографиям. Размеры и свет приблизительны.
- **Мои вещи** позволяет добавить вещь, распределить содержимое коробки по местам и увидеть, что осталось без пары. Для фоторазбора нужно отдельное подтверждение отправки изображения и настроенный Codex CLI.
- **Паспорт квартиры** хранит записи, показания и документы. В разделе **Безопасность** показаны предлагаемые точки установки. Статусы вносятся вручную.

| Вид двора | Карта безопасности |
| --- | --- |
| [![Двор летом](docs/screens/yard.png)](docs/screens/yard.png) | [![Семь точек на плане](docs/screens/safety.png)](docs/screens/safety.png) |

**Где данные.** В Windows приложение использует `%LOCALAPPDATA%\Sortit\personal.sqlite`. База содержит личные записи и вложения. Перед переносом сохраните её резервную копию отдельно от кода. В Git хранится [модель квартиры](profile/README.md). Изменения в установленном профиле нужно копировать отдельно. [Сборка, хранение и восстановление](ledger/README.md).

## Исследования и прототипы

- [Библиотека исследований 2026 года](research/archive-2026/README.md) объединяет сравнение движков, модели освещения, эксперименты с укладкой и отчёты об устройстве дома. Скачайте проект и откройте нужный HTML-файл в браузере.
- [Проверка истории ремонта дома](research/household-methods.md) содержит обезличенный шаблон запроса в ТСЖ.
- [Каталог 209 рабочих веток](research/workers/README.md) хранит версии прототипов. Откройте раздел и выберите хеш, чтобы посмотреть код эксперимента.
- [Исследования комнаты](research/02r/) и [сравнение движков](research/11r/) содержат исходные материалы и контрольные примеры.
- [Проверки старых версий](research/workers/replays/README.md) описывают проблемы с записью из нескольких окон. Используйте для них отдельную копию и вымышленные записи.

**Для реального учёта выбирайте сборку с SQLite.** В демонстрационной версии записи хранятся в браузере. При одновременной записи в двух вкладках часть изменений может потеряться.

## Engineering

The packaged service uses loopback HTTP and SQLite. The independent static demo uses an example scene and browser storage. To run the demo only, serve the checkout locally.

```sh
python3 -m http.server 8123 --bind 127.0.0.1
```

Open [the static demo](http://127.0.0.1:8123/web/). [Web architecture](web/README.md) · [Release checks](docs/CONSOLIDATION.md)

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
