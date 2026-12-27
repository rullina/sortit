# One-file desktop experiment

Build from the repository root with Node 24.4+ and its experimental VM modules flag. No package install, server, personal home or external assets.

```sh
node --experimental-vm-modules --test offline/build.test.mjs
node --experimental-vm-modules offline/build.mjs ../Sortit.html
```

Choose a new HTML path outside the checkout. Double-click that file in a modern desktop browser with import maps. Use a separate clean browser profile and synthetic data only. The page includes the example apartment, CSS, fonts, license notices, linked modules and packing scripts. The viewer uses the existing engine. Its flat plan also works with `?flat`. The page blocks network fetches. Sidecar `?home=` files and hosted storage are outside this experiment.

Records and photos stay in the browser. The HTML file is not a backup. Do not rely on isolation between local files or portability across paths, profiles, browser versions or devices. [File URL storage behavior varies](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage#description). The experiment retains the source application's storage and solver limitations. Keep the served application if the target browser cannot reopen the log, load its assets or support the fallback.

The build follows imports from `web/app.js`, rewrites static imports to bare identifiers, and links them before output. [Data URLs cannot resolve relative modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/import#module_specifier_resolution). Existing `SORTIT_FILES` hooks receive the demo layout and local Blob URLs for packing. Recheck the build and browser after changing assets, dynamic loading, imports or entry markup.

For a browser check, make Playwright available to Node and install desktop Chrome separately. Use an existing empty evidence directory. This test launches one headless Chrome at a time with a new temporary profile, offline and sandboxed. It closes Chrome and reopens the same profile with WebGL disabled. It retains the synthetic profile in the system temporary directory. Console errors make the check fail even when the checklist works.

```sh
node --experimental-vm-modules offline/check.mjs ../Sortit.html ../evidence --restart
```
