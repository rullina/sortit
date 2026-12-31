# Sortit · Build verification

[Closeout](../../Closeout.md) · [Project status](https://github.com/rullina/sortit/blob/astra/integration/docs/ASTRA-STATUS.md)

**Product `0c905411343607f929913cab16021dd15300027e`** · synthetic data only. No public rollout. Standalone SHA-256 `2022942bbad306bc0c95932d0fe2868b554fbdb5b45fbea2ad21b74d8b3bcc9f`. [Package inventory](package-preflight.json) · 70 modules and 83 served files. [Builder result](result.json).

The [fresh automated run](validated-browser.json) passed 140 product tests, six runner checks, three packing presets, eight transport checks and all 22 Chrome scenarios with 206 assertions. Chrome used NVIDIA Direct3D11 for 21 scenarios and the flat view for one. The [separate direct checkout](validated-cpu.json) passed the same 140 product tests. These are two runs of the same tests, so the counts are reported separately. All three external builder checks passed.

Both the [standalone and served-format checks](final-packages.json) confirmed enabled focus before Tab, all four notices, Escape to the original Menu button and an exact 165-event reload after a synthetic edit. The served-format test intercepted local requests and verified their bytes. The full browser suite used a loopback server.

| Format | Notices | Reloaded test data |
| --- | --- | --- |
| File | [Menu](file-notices.png) | [Reload](file-reload.png) |
| Served | [Menu](served-notices.png) | [Reload](file-reload.png) |

## Earlier failures and outstanding risks

- [Stage 1](stage-1.json) · [Stage 2](stage-2.json). The [first file test](initial-focus-failure.json) restored focus to the hallway. Its [unchanged replay](unchanged-replay.json) passed. The subsequent correction moved focus capture earlier.
- [Additional cases](supplemental.json). In both formats a backdrop click loses keyboard focus and the slash shortcut can move focus behind the open menu. Tab can then miss the dialog. Replacing a control in a simulated child dialog also lost focus. Ordinary keyboard entry, the two Tab boundaries, Escape, pointer entry and the actual label-dialog replacement worked.
- [Bag exceptions](solver-adverse.json). Both normal previews passed. A valid oversized item produced a zero-step Play exception. An injected timeout also reproduced stale reuse. The implicated UI remains unchanged in this delivery.
- First verifier run stopped on two local fetch errors. Repeating the unchanged verifier and then the full suite succeeded. Final browser log · [Direct checkout](direct-product.json) · Wrapper checks. Browser and direct test records were verified separately against the same product, source tree and mirror. Timing is diagnostic. Other projects shared the PC.

The raw local records can contain machine paths. Keep them out of public source control.
