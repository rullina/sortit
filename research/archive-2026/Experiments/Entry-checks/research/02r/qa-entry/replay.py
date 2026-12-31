"""Offline CPU replay. Supply a new evidence folder outside the repository."""
from pathlib import Path
from subprocess import PIPE, check_output, run
import io
import json
import os
import re
import sys

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
PINS = json.loads((HERE / "pins.json").read_text(encoding="utf-8"))
WANTED = re.compile(r"(?:web(?:/views)?|capture|care|trips|equipment|inventory|scene|research/02r/0[78]-[a-z]+)/[^/]+\.(?:js|json|mjs)")
PANELS = ("phrase-policy", "command", "quantity", "trips", "credit", "notes", "photo", "chain")


def git(*args, data=None):
    return check_output(["git", "-C", str(REPO), *args], input=data)


def snapshot(root):
    # Extract Git blobs directly, independent of checkout filters or uncommitted files.
    files = {}
    for short, pin in PINS.items():
        if short != pin[:7] or not re.fullmatch("[0-9a-f]{40}", pin):
            raise ValueError(pin)
        for entry in git("ls-tree", "-r", pin).decode("utf-8").splitlines():
            meta, name = entry.split("\t", 1)
            mode, kind, oid = meta.split()
            if name != "contracts/v1/room-trip.json" and (
                not WANTED.fullmatch(name) or ".test." in name
            ):
                continue
            assert mode in ("100644", "100755") and kind == "blob" and "\\" not in name
            files.setdefault(oid, []).append(root / short / name)
    requests = "".join(oid + "\n" for oid in files).encode("ascii")
    stream = io.BytesIO(git("cat-file", "--batch", data=requests))
    for oid, paths in files.items():
        actual, kind, size = stream.readline().decode("ascii").split()
        assert oid == actual and kind == "blob"
        content = stream.read(int(size))
        assert stream.read(1) == b"\n"
        for path in paths:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)
    assert not stream.read()
    (root / "pins.json").write_text(json.dumps(PINS, indent=2) + "\n", encoding="utf-8")


def main():
    if len(sys.argv) < 2:
        raise SystemExit("python replay.py NEW_OUTPUT_DIRECTORY [PANEL ...]")
    dest = Path(sys.argv[1]).resolve()
    if dest.is_relative_to(REPO):
        raise ValueError("Keep evidence outside the worktree")
    panels = set(sys.argv[2:] or PANELS)
    if panels.difference(PANELS):
        raise ValueError(panels.difference(PANELS))
    if "credit" in panels:
        panels.add("command")
    dest.mkdir(parents=True, exist_ok=False)
    snapshot(dest / "src")
    env = dict(os.environ, SORTIT_QA_SRC=str(dest / "src"), TZ="UTC")
    for panel in PANELS:
        if panel not in panels:
            continue
        raw = run(["node", str(HERE / panel / "run.mjs")], env=env,
                  stdout=PIPE, check=True, timeout=60).stdout
        receipt = json.loads(raw)
        rows = receipt["cases"]
        assert receipt["panel"] == panel and receipt["pins"] and receipt["limits"]
        assert rows and len(rows) == len({row["id"] for row in rows})
        assert all({"expected", "observations", "verdict"} <= row.keys() for row in rows)
        (dest / f"{panel}.json").write_bytes(raw)
        print(panel, len(rows), "cases")


if __name__ == "__main__":
    main()
