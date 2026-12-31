# Historical QA replays

These manual probes use synthetic fixtures at the original Git revisions. Keep them outside the product test suite. The two patches are unapplied proposals. No personal profile, live provider, browser, downloads or package installation are needed.

## Run one or more checks

Use PowerShell 7, Git with full history and Node 24.24.0. Start at the repository root. The setup creates a disposable local clone, places the older Journal reader beside it and restores the original file extensions outside Git. Text is normalized to LF. Leave the source checkout unchanged.

```powershell
$replays = (Resolve-Path 'research/workers/replays').Path
$scratch = Join-Path ([IO.Path]::GetTempPath()) ('sortit-' + [guid]::NewGuid())
$trial = Join-Path $scratch 'trial'
git clone --quiet --no-hardlinks --no-checkout -c core.autocrlf=false . $trial
if ($LASTEXITCODE) { throw 'Cannot create local replay clone' }
git -C $trial worktree add --quiet --detach (Join-Path $scratch '05-journal-time') bd8174e135497767adb30d669d0fc2cdc71b6709
if ($LASTEXITCODE) { throw 'Journal reader revision unavailable' }
Get-ChildItem -LiteralPath $replays -Filter '*.txt' -File | ForEach-Object {
    $text = [IO.File]::ReadAllText($_.FullName).Replace("`r`n", "`n")
    [IO.File]::WriteAllText((Join-Path $scratch $_.BaseName), $text)
}
function Invoke-SortitArchiveCheck([string]$Name, [string]$Pin) {
    git -C $trial switch --quiet --detach $Pin
    if ($LASTEXITCODE) { throw "Missing revision $Pin" }
    Push-Location -LiteralPath $trial
    try {
        if ($Name -in 'estimate','foreign') { git apply --check "../$Name.patch" }
        elseif ($Name -eq 'writer-lock') { node ../writer-lock.mjs . }
        elseif ($Name -eq 'startup') { node --experimental-vm-modules ../startup.mjs }
        elseif ($Name -in 'restore','undo') { node "../$Name.mjs" . $Pin }
        else { node "../$Name.mjs" }
        Write-Host "$Name exited $LASTEXITCODE"
    } finally { Pop-Location }
}
Write-Host "Disposable folder $scratch"
```

Choose individual lines after setup. The final diagnostic deliberately retains two failing assertions.

```powershell
Invoke-SortitArchiveCheck journal        5815bbdf9268049f14f0ac569d1682b2a3d39566
Invoke-SortitArchiveCheck lifecycle      ead6ca0cdf50df24015587eda8f4045d9666d797
Invoke-SortitArchiveCheck startup        fe95daf3e21ae56382655e46447dd4eeb318ded0
Invoke-SortitArchiveCheck writer-lock    b02ad84e156ed08c2378ecfe03654754c925d2fa
Invoke-SortitArchiveCheck restore        6079b69746e20406f13b82258e0282168440772c
Invoke-SortitArchiveCheck undo           f5b652048d0d7abf352164596362c98673d5d68b
Invoke-SortitArchiveCheck menu           aac43e3f7faf94db3f336eadb009133c291d3f2b
Invoke-SortitArchiveCheck loans          3cac086eea78c27584be3a4f2d42bc42f8fef612
Invoke-SortitArchiveCheck trip-evidence  595211684a0a601945bac126ea8668389f232b46
Invoke-SortitArchiveCheck bag-controls   4414b2956a6e138f93ed46ce49f9946b5ed809e1
Invoke-SortitArchiveCheck estimate       5dd3d802bcbb74f5a13e931c63d0296a3407e97c
Invoke-SortitArchiveCheck foreign        453200b067f0557122880bee0fdcf3a6d350c853
Invoke-SortitArchiveCheck provider       6992dd01096125517af717a6e130eafa30376a7e
```

## Observed results on the pinned revisions

| Replay | Result and scope |
| --- | --- |
| `journal` | 17/17. Exercises grouping, export, undo and reading records with the previous implementation. |
| `lifecycle` | 11/11. Includes a legacy writer that acknowledges an update later lost to the guarded writer. |
| `startup` | 25/25 with the experimental VM modules flag. Simulates concurrent starts, lock denial and released callbacks. |
| `writer-lock` | 18/18 checks. Both `mixed-during-write` results show `lostB: true`. A successful exit confirms that this fault was reproduced. |
| `restore` | 41/41 with the corrected dated recovery fixture. Includes primary refusal, readback faults and prior-copy exchange. |
| `undo` | Five recovery cases, including altered prior data and denied verification. Check the JSON output for the state actually reopened. |
| `menu` | 8/8 on simulated import completion and stale or denied operations. No photo decoding or disk persistence. |
| `loans` | Passed synthetic keyboard, visibility, stale focus and duplicate-name controls. |
| `trip-evidence` | 13/13 on changes to the bag, pocket, trip and leg. Uses the demo inventory. |
| `bag-controls` | Passed simulated timeout and renderer recovery. All six mock workers closed. |
| `estimate` | Patch applicability only. Distinguishes inferred bag contents from generic estimates. Browser wording and ordering remain unverified. |
| `foreign` | Patch applicability only. Refusing an unknown generation also blocks valid replacements. Never use this as an automatic sync policy. |
| `provider` | 3/5, exit 1. The simulated peer update fails to restart the app. Provider replacement fails to retain and adopt the expected copy. |

All other commands returned zero. The checks exercise historical code under controlled faults. They do not establish current release readiness, cross-tab safety, complete backups or hardware behavior.
