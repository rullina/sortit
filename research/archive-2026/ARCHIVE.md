# Archive scope and verification

Preserve this directory at `research/archive-2026/` in the Sortit checkout. Some early studies use relative references to `packing/transport/`, `research/sorting/`, `docs/` or `inventory/`. HTML pages use sibling files. Opening a single HTML attachment may lose images. Use synthetic data and a disposable browser profile for the demos. Results and release decisions describe the dates, commits and harnesses named in each report.

## Runnable studies

| Package | Entry point and scope |
| --- | --- |
| Two renderers, six synthetic rooms | Open [Apartment](Engine-trials/Apartment/index.html) locally. Run `node verify.mjs` in its directory for file, fixture and script checks. [Controls and licenses](Engine-trials/Apartment/README.md) |
| Four renderers, one studio | Run `node verify.mjs --final` in [Studio](Engine-trials/Studio/README.md) to check the archived package. For an interactive session run `node start.mjs` and use the printed loopback URL. [Comparison](Engine-trials/Studio/Comparison.html) |
| Cloth, contours, intent, room sketch and gallery | Run `node serve.cjs` in [Evening Lab](Experiments/Evening-lab/Readme.txt) with Node.js 24. Follow the printed local URL. Stop the process with Ctrl+C. |
| Packing | [Early alternatives](Early/Research/alternative/packing/offline.html), [one-shirt test](Experiments/Early/pack-13/T-shirt-fit.html), [packing guide](Experiments/Early/pack-16/Pack-guide.html), [method](Experiments/Packing/decision.md) and [holdout](Experiments/Packing/holdout/README.md). The early physics entry is the [planner with the lab selected](Early/Sortit%20Pack.html#lab). |
| Synthetic observations and physics | See [Study V2](Study-V2/README.md). The report uses archived measurements. Reproduction may change timings and overwrite results. Use a scratch copy and the named revision. |

Verification scripts inspect frozen evidence. They do not run a new user study or establish product readiness. Renderer demos include version-specific dependencies in their original locations with license and notice files. Apartment uses Three.js and Babylon.js. Studio also contains PlayCanvas and Manrope. Evening Lab includes its own font licenses. Embedded credit blocks remain in the early demonstrations.

## Reading the evidence

- [Engine decision](Engine-trials/Decision.md) · [cost of replacing both viewers](Engine-trials/Appendix/index.html) · [pointer ownership](Engine-trials/Appendix/Pointer.md) · [recovery](Engine-trials/Draft-recovery/Decision.md) · [retest](Engine-trials/Restored-edit/Decision.md)
- [Household behavior](Research/README.md) · [selection criteria](Research/Preselection/README.md) · [action review](Research/Action-review/README.md) · [QA review](Checks/Review/QA.md)
- [Hour 1](Reports/Hour-01.html) · [2](Reports/Hour-02.html) · [3](Reports/Hour-03.html) · [4](Reports/Hour-04.html) · [5](Reports/Hour-05.html) · [6](Reports/Hour-06.html) · [7](Reports/Hour-07.html) · [8](Reports/Hour-08.html). The last hourly checkpoint predates [final verification](Checks/Closeout/README.md).

## Publication boundaries

Private household photos, address-level house research, source spreadsheets, exact map deep links, account and local installation details, private databases and backups, online exports, chat registers, large raw datasets and temporary traces are excluded. The map studies retain attributed illustrative scenes and city-level weather inputs. No private photograph gallery, video render, third-party document scan, Git bundle, installed package tree, or raw client profile is included.

Where evidence was excluded, the historical link labels identify the original artifacts. Some scripts and reports refer to unbundled revisions, QA trees or ZIPs. These are historical methods and may require the original development environment. External source links and commit URLs are retained as recorded. Their current availability has not been rechecked. Old instructions, schedules and release holds record scope at that time.

Duplicate print exports, generated covers and intermediate builds are omitted. Shared images are referenced by relative paths. Identical files can remain inside integrity-checked packages, fixture directories and license sets because the original verifiers or harnesses address them individually. Archive-local Git attributes preserve original line endings. The research pages have been adapted only for privacy, attribution and portability. Any cited pre-publication hashes apply to the original artifacts.

[Research index](README.md)

