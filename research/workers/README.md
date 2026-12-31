# Sortit · экспериментальные ветки

Каталог содержит 209 имён рабочих веток. Некоторые из них указывают на одну и ту же версию. В каждом разделе короткий хеш открывает исходный проект целиком на момент эксперимента. Для запуска обычного приложения используйте [инструкцию в корне репозитория](../../README.md).

[Исследования взаимодействия с комнатой](../02r/) · [Сравнение движков](../11r/) · [Проверки домашних сценариев](../household-pr7/) · [Воспроизведение старых ошибок](replays/README.md)

| Area | Snapshots |
| --- | ---: |
| [01 · Household evidence and note review](catalog/01.md) | 4 |
| [02 · Room viewer engines](catalog/02.md) | 6 |
| [02r · Room interaction studies](catalog/02r.md) | 6 |
| [03 · Keyboard focus and controls](catalog/03.md) | 9 |
| [03d · Design directions and trip dialogs](catalog/03d.md) | 9 |
| [04 · Light atelier](catalog/04.md) | 2 |
| [04l · Practical lights](catalog/04l.md) | 1 |
| [04p · Interaction, relief and attachments](catalog/04p.md) | 5 |
| [04r · Restoration](catalog/04r.md) | 1 |
| [05 · Inventory, time and multi-writer proposals](catalog/05.md) | 33 |
| [05u · Undo, labels and review states](catalog/05u.md) | 12 |
| [06 · Packing, travel and recovery](catalog/06.md) | 34 |
| [06e · Trip identity](catalog/06e.md) | 1 |
| [06l · Packing solver alternatives](catalog/06l.md) | 12 |
| [07 · Equipment and cable layouts](catalog/07.md) | 19 |
| [08 · End-to-end QA](catalog/08.md) | 8 |
| [08r · Recovery and migration tests](catalog/08r.md) | 10 |
| [10 · Integration and offline checks](catalog/10.md) | 21 |
| [10q · Verification runner](catalog/10q.md) | 1 |
| [11g · Engine gallery](catalog/11g.md) | 5 |
| [11r · Engine parity, capture and export](catalog/11r.md) | 10 |

## Restore a snapshot

Use a full clone. A ZIP download or a shallow clone can omit historical objects. From the repository root run the following commands to inspect the empty-plan trial separately from your main worktree.

```sh
python research/workers/verify.py
git worktree add --detach ../sortit-empty-plan 3cd5543
```

Use an unused path for the additional worktree. The catalog links contain the full commit IDs. [The manifest](worker-manifest.json) maps branch names, revisions and changed paths to blobs. Its `main` field records the pre-consolidation checkpoint. The [earlier accepted revisions](previous.md) have identical trees to their corresponding squash commits.

## What the archive preserves

The catalog merges join the parent histories of 142 independent worker revisions. The release branch retains its tested runtime files. Competing proposals remain accessible at their exact commits. A historical checkout can be incomplete, have dependencies or reproduce known failures. Check its notes before running it and use synthetic data.

The [replay notes](replays/README.md) distinguish expected checks, known loss cases and draft patches. The earlier storage tests include acknowledged changes lost under mixed writers. These replays target their pinned implementations.

The 120 research files from the worker histories were also restored in the normal source tree. The 11R packaging studies need separately assembled assets and their original license notices. Run the portable room trials from the repository root with Node 24.

```sh
node --test "research/02r/**/*.test.mjs" "research/02r/**/*.test.cjs"
```
