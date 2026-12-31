"""Validate the frozen report collection, independent of the current working directory."""
from hashlib import sha256
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ARCHIVE = ROOT / "archive-2026"


def main():
    expected = {}
    for row in (ROOT / "archive-2026.sha256").read_text(encoding="utf-8").splitlines():
        digest, name = row.split("  ", 1)
        if name in expected:
            raise SystemExit("Repeated path in manifest: " + name)
        expected[name] = digest
    present = {file.relative_to(ARCHIVE).as_posix(): file for file in ARCHIVE.rglob("*") if file.is_file()}
    errors = []
    for name, expected_hash in expected.items():
        file = present.get(name)
        if file is None or file.is_symlink():
            errors.append(f"Missing or linked file: {name}")
        elif sha256(file.read_bytes()).hexdigest() != expected_hash:
            errors.append(f"Changed content: {name}")
    if errors:
        raise SystemExit("\n".join(errors))
    extra = sorted(set(present) - set(expected))
    print(f"{len(expected)} archived files verified. {len(extra)} additional files outside the manifest.")
    for name in extra:
        print("Local file:", name)


if __name__ == "__main__":
    main()
