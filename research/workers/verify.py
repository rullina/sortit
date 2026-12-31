"""Verify that the worker catalog resolves in a full clone, without checking out a branch."""
from pathlib import Path
import json
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, encoding="utf-8").splitlines()


def main():
    manifest = json.loads((HERE / "worker-manifest.json").read_text(encoding="utf-8"))
    branches = manifest["branches"]
    by_name = {item["name"]: item for item in branches}
    if len(by_name) != len(branches):
        raise SystemExit("Duplicate name in catalog")
    tips = {item["sha"] for item in branches}
    parents = {item["sha"] for item in branches if item["independent"]}
    available = set(git("rev-list", "HEAD"))
    expected = tips | {manifest[key] for key in ("base", "main", "product")}
    missing = expected - available
    if missing:
        raise SystemExit(f"{len(missing)} revisions missing from HEAD. Use a full clone of main.")
    for stage in {item["name"].split("/")[1] for item in branches}:
        page = (HERE / "catalog" / (stage + ".md")).read_text(encoding="utf-8")
        for item in branches:
            if item["name"].split("/")[1] == stage:
                if item["sha"] not in page or item["name"] not in page:
                    raise SystemExit("Unindexed branch " + item["name"])
    restored = 0
    files = {line.split("\t", 1)[1]: line.split()[2]
             for line in git("ls-tree", "-r", "HEAD", "--", "research")}
    for path, record in manifest["paths"].items():
        for variant in record["variants"].values():
            for name in variant:
                if path not in by_name[name]["paths"]:
                    raise SystemExit(f"Inconsistent record for {name} at {path}")
        if path.startswith("research/"):
            actual = files.get(path)
            if actual not in record["variants"]:
                raise SystemExit("Research file differs from archived variants at " + path)
            restored += 1
    print(f"{len(branches)} branch names, {len(tips)} commits, {len(parents)} independent tips, "
          f"{restored} research files verified in HEAD")


if __name__ == "__main__":
    main()
