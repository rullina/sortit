# Live desktop checks | 27 December 2026

> Archive note. Evidence labels identify the original checks. Raw logs, browser captures and temporary files are omitted.

Headless Chrome 160.0.8195.44 on Windows. One browser at a time with synthetic data and fresh contexts. Times are UTC. These pins are separate prototypes.

## Return and unpack

| Action | PR 7 b02ad84 | Candidate 61364c3 |
|---|---|---|
| Check all but G01 for return, open warning, cancel | 192 events, unchanged | 192 events, unchanged |
| Confirm departure without G01 | Added a loss and a departure. Ready became true. | Added only the departure, pending origin recorded. Ready stayed false. |
| Go home and reload | G01 still shown as lost | G01 pending and actionable |
| Report G01 found or lost | No separate pending status | Found and explicit loss were distinct. Undo and reload restored pending for each. |
| Check all 12, depart, unload every unit, close and reload | Passed, 208 events | Passed, 208 events |

PR 7 trace · Candidate trace. Both used the flat layout with WebGL available. The candidate probe includes extra actions that require its updated interface. Neither run assessed disabled WebGL.

## Guarded startup

**b183964** with the 81240e8 packaging tool produced a file matching the independent build byte for byte. SHA-256 9125bd0dd42544e24db020b6b6a6ec809dd22f43ff674c2565a7800308cca56c. The served site used the same app and store.

- Three paired-tab checks passed with native Web Locks. On one HTML path, two different file paths and one local HTTP URL, the second tab showed a dated snapshot. The reader could not save, and the writer retained both acknowledged changes after both tabs closed with notifications suppressed. Each reopening obtained write access on the first attempt.
- Two copies of the HTML shared the same home data and lock in this profile. File names do not guarantee independent storage. This observation is specific to the tested Chrome configuration.
- All 16 failure and recovery checks passed. Both transports covered denied and missing locks with empty, valid, malformed and previously damaged records. The reader snapshot disclosed the date and excluded photos. The damaged startup kept the original bytes recoverable. Failure injection applied to the initial page, then reload used native locking.

Older versions that ignore the lock still present a data-loss risk. These results exclude external providers, photo consistency and simultaneous use across devices.

## Windows runner

The filtered smoke test on fefeb7f passed 1/1 with 15/15 assertions. Chrome reported NVIDIA Direct3D11 and two document responses with HTTP 200. The process exited normally. This test covers startup and one scenario.

## Separate graphics interruption test

Desk 11A recorded a controlled Chrome interruption on PR 7. After the graphics context returned, the panel still showed the edit. Save reported success, but the variant held no moves. Reload showed the old position. The uninterrupted control preserved the change. Both logs grew from 164 to 165 events. This shows why event counts alone are insufficient. Verify the selected object, shelf and exact position before saving and after reload. This case is outside the 22-scenario suite.

## Full serial Windows run

**22/22 scenarios and 206/206 runtime assertions passed.** Full log · 22 expected names · Verification · Process exit · Resource check.

At 16:54:55 UTC the machine had 10.18 GiB free and no other detected headless browser. The process exited normally at 16:57:24 after 149.46 seconds. The output contains 22 unique successes in the expected order, 28 document responses with HTTP 200 and no logged errors. All 21 3D checks reported NVIDIA Direct3D11. The flat case correctly reported no WebGL2 viewer.

Run from clean fefeb7f2177c3b66645b570d95f6f74db84fc8f5 with the installed Playwright CLI module on NODE_PATH and no preload.

~~~powershell
node web/check.cjs --channel chrome --gpu --serial --progress
~~~

The runner changed Windows URL handling, diagnostics and per-case cleanup. It ran a single worker on the original PR 7 product. The 22 scenario bodies retained their 184 assertion sites. Runtime counts include repeated checks and final page-error assertions. The earlier software-flag run used two contexts and suffered memory pressure. Multiple conditions changed. The comparison cannot isolate the cause of the failures or measure speed gains.

These scenarios exclude several targeted failures elsewhere in this report. They do not clear the release hold.

### Independent recovery retest

Desk 11A's seven follow-up cases passed on d4c3848. The reloaded edit retained the moved cabinet and shelf. Escape during graphics loss, cancel, fresh editing and flat startup were also covered. This is a separate graphics revision.
