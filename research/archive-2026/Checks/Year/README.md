# Sortit desktop study · 08R

Open index.html offline. Copy the entire portable folder to retain the two data downloads. The page embeds all six unmodified screenshots. English captions explain the original Russian interface. No installation or service is required.

## Verification completed 2026-12-27 16:39:13Z

- Compared the six source records listed in records/results.json against their SHA-256 hashes. Source names are archive references relative to the 08R desk. The packet works without that archive.
- Matched records/year-v1.json byte for byte to the search fixture. Recounted 600 numbered items, five places, 2,666 unique events and 2,061 sightings across every UTC date of 2025. The year is synthetic.
- Checked four timing series of 20 cycles against the reported medians and nearest-rank 95th percentiles. Samples use rounded milliseconds. The Node storage check is separate from the Chrome tests.
- Matched 12 search submissions to their result counts, selected cards, storage checks and timing samples. The first pair counts for accuracy only. Recomputed medians for the other five pairs.
- Compared both sets of 19 keyboard checks to the recorded outcomes. Each used a fresh 164-event demo. The appended event matched the reloaded event in each run. The two event IDs are e-my5zf6vn20uar and e-my5zl3z12qgeb.
- Decoded and matched six embedded 1440 × 900 PNG files to the original bytes and hashes. Checked 16 page anchors and two local downloads. No remote resources.
- Static review only. No new browser session, layout rendering or app test. Results concern baseline b02ad84e156ed08c2378ecfe03654754c925d2fa only. See the Evidence section for browser versions and untested controls.

## Verify the copy

From the copied folder in PowerShell, run the following. A mismatch or missing file stops verification.

~~~powershell
Get-Content -LiteralPath ./SHA256SUMS.txt | ForEach-Object {
    $expected, $file = $_ -split '  ', 2
    $actual = (Get-FileHash -LiteralPath $file -Algorithm SHA256 -ErrorAction Stop).Hash
    if ($actual -ne $expected) { throw "Checksum mismatch for $file" }
    "Verified $file"
}
~~~
