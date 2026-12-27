# Catalog validation in the guarded replay lab

Local synthetic diagnostics only. No product edits, test votes or performance claims. This host changes setup, reads the framebuffer and isolates one library. Never pool its runs with the original measurements.

## Catalog check

This isolated variant carries forward only the guarded lab from `92d3a2a`. That version could confirm a return even when the fetched catalog omitted the head. Before projection or Find, both paths now check the decoded [synthetic v1](../../contracts/v1/room-trip.json) inventory by ID, both homes, the critical head and its stand link, the five parent links, and the visual head box at exactly 55 × 65 × 55 mm. The original event and trip checks still determine the result. Invalid input leaves the identity hidden, location and trip unknown, and renderer inactive.

Source tests inject ten malformed responses at all six observations in both modes. Reversing catalog row order keeps every valid projection. The fixed geometry excludes other positive sizes and extra inventory. Revisit this restriction before any variable inventory trial. Labels and unrelated contract sections are outside this replay. Earlier browser results belong to their original pins only.

## Reproduce

Use Node 24 from the catalog worktree root. No install or network download.

```sh
python -B contracts/v1/check.py
node scene/lab02/source.test.mjs
node scene/lab02/serve.mjs
```

Open a printed loopback URL in a temporary browser profile. Append `&obs=obs5` for the open return check or `&obs=obs2` for the coarse cabinet. Omitted observation uses the original obs4 overview. Use `&flat` to start in text. The server accepts GET on its assigned loopback host only. Stop it with Ctrl+C.

The server expects these read-only sibling paths under one lab root. The catalog worktree is `trees/02-05-catalog` from b02ad84. The original worktrees own adapter sources and library instructions. No copied libraries.

| Path | Pin | Dependency |
| --- | --- | --- |
| base | b02ad84 | contracts/v1/room-trip.json and scene/vendor |
| trees/02-01-three | 1d5b9f0 | Three.js 0.160.1, MIT |
| trees/02-02-babylon | 02586c9 | Babylon.js 7.54.3, Apache-2.0 |
| trees/02-03-playcanvas | ef6db78 | PlayCanvas 2.8.0, MIT |
| trees/02-04-ogl | 6afbc27 | OGL 1.0.11, Unlicense |

Keep the original `evidence/02/vendor/{babylon,playcanvas,ogl}` folders and accompanying licenses. Verify sibling pins before testing. The server does not enforce Git revisions. Original synthetic geometry, poses and path come from 1d5b9f0. The test compares all six valid projections, batches and camera matrices to that source.

## Challenge the host

1. Search for `head` at obs2. Expect Cabinet 01. At obs5 expect Front pocket and an open return check for the head. Keys 1–5 visit overview, cabinet, shelf, pocket and bag. Viewing another place never changes the last observation. An explicit shelf camera is independent of head evidence.
2. Start Play route. Press Escape even inside Find, or submit a stable ID. Confirm motion stops and the requested view persists. The diagnostic `window.lab.measure()` promise reports cancellation. It returns no timing data.
3. Trigger `WEBGL_lose_context` while moving. Expect text immediately, the same warning and a keyboard Retry 3D button. Request another view while lost. On verified restoration expect the last requested stable pose on the original canvas. On failure use Retry 3D for a new canvas. Repeat and check that a late restoration from an old canvas cannot change the new view.
4. Deny context creation. Retry while denied and after permitting it. Compare actual screenshots, keyboard response and storage before and after reload. Preserve a synthetic value under the local storage key `test` and record every storage method call. Empty storage alone cannot prove read-only behavior.
5. Try `&obs=obs9`, `&obs=obs2%20`, `&obs=` and duplicate observations. Expect unknown location and trip status with no lookup or canvas image. Missing or contradictory event tuples, trip checks or outbound snapshot also invalidate the fixed replay. This guard is specific to the v1 example.

## Limits and reversal

The host cancels scheduled frames and invalidates late setup results. It requests restoration before adapter listeners and rebuilds a renderer on the same canvas. Loss during asynchronous construction requires a fresh canvas to avoid racing two constructors. A 15-second setup timeout returns to text. Rendering stays hidden outside ready mode. No adapter guarantees are inferred.

The first working context captures five distinct nonuniform 960 × 540 RGBA buffers, about 9.9 MiB retained. Each stable pose must match its baseline exactly. Readback stalls the GPU and exact comparison can reject harmless driver variation. The first frame may itself be wrong. Check independent screenshots before acceptance. Reject this approach if a stale frame, changed check, unhandled error or storage mutation survives, or a required recovery loses keyboard access.

The pinned Babylon UMD writes and deletes `localStorage.test` during import. The loader keeps its own hidden same-origin frame alive and sets only that frame's localStorage to undefined before script evaluation. The built-in in-memory fallback handles the probe. Parent storage and browser prototypes remain unchanged. This is limited to the trusted pinned file and Float32 fixture. Same-origin frames cannot isolate hostile code. Test other data types and versions separately.

Source tests use DOM and GL substitutes plus the actual UMD in a Node VM. They cannot establish browser recovery, renderer parity, hardware performance or owner acceptance.
