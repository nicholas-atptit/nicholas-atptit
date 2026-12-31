"""Refresh and verify the measured fields in data/artifacts.json.

File size, page count and image dimensions are read from the files under public/,
so they are never typed by hand. Run with --check in CI to fail on any drift.

    uv run --with pypdf --with pillow python scripts/sync_artifacts.py
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
REGISTRY = ROOT / "data" / "artifacts.json"


def webp_size(path: Path) -> tuple[int, int]:
    """Read WebP canvas size from the container header (no image library needed)."""
    head = path.read_bytes()[:30]
    if head[:4] != b"RIFF" or head[8:12] != b"WEBP":
        raise ValueError(f"not a WebP file: {path}")
    kind = head[12:16]
    if kind == b"VP8 ":
        return int.from_bytes(head[26:28], "little") & 0x3FFF, int.from_bytes(head[28:30], "little") & 0x3FFF
    if kind == b"VP8L":
        bits = int.from_bytes(head[21:25], "little")
        return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    return int.from_bytes(head[24:27], "little") + 1, int.from_bytes(head[27:30], "little") + 1


def page_count(path: Path) -> int:
    try:
        from pypdf import PdfReader
    except ImportError:  # CI has no PDF library: count page objects instead.
        data = path.read_bytes()
        counts = [int(n) for n in re.findall(rb"/Type\s*/Pages\b[^>]*?/Count\s+(\d+)", data)]
        counts += [int(n) for n in re.findall(rb"/Count\s+(\d+)[^>]*?/Type\s*/Pages\b", data)]
        return max(counts, default=0)
    return len(PdfReader(path).pages)


def measure(record: dict) -> dict:
    record = dict(record)
    record["image"] = [
        {"path": v["path"], "width": size[0], "height": size[1]}
        for v in record["image"]
        for size in [webp_size(PUBLIC / v["path"])]
    ]
    if record.get("path"):
        document = PUBLIC / record["path"]
        record["bytes"] = document.stat().st_size
        pages = page_count(document)
        record["pages"] = pages or record.get("pages")
    return record


def main() -> int:
    current = json.loads(REGISTRY.read_text(encoding="utf-8"))
    shared = [r for r in current if r["sharing"]["status"] == "established"]
    subjects = [r["subject"] for r in shared]
    if len(subjects) != len(set(subjects)):
        print("ARTIFACT CHECK FAILED: two published records show the same subject", file=sys.stderr)
        return 1
    unexplained = [r["id"] for r in shared if r["sharing"].get("basis") not in {"owner_declaration", "owner_instruction", "verified_permission"}]
    if unexplained:
        print("ARTIFACT CHECK FAILED: established without a basis: " + ", ".join(unexplained), file=sys.stderr)
        return 1
    updated = [measure(r) if r in shared else r for r in current]
    if "--check" in sys.argv:
        if updated != current:
            print("ARTIFACT CHECK FAILED: run scripts/sync_artifacts.py", file=sys.stderr)
            return 1
        listed = {v["path"] for r in shared for v in r["image"]} | {r["path"] for r in shared if r.get("path")}
        stray = [p.relative_to(PUBLIC).as_posix() for p in (PUBLIC / "library").rglob("*") if p.is_file()]
        stray = [p for p in stray if p not in listed]
        if stray:
            print("ARTIFACT CHECK FAILED: files without established sharing eligibility: " + ", ".join(stray), file=sys.stderr)
            return 1
        print(f"ARTIFACT CHECK PASS: {len(shared)} published, {len(current) - len(shared)} withheld")
        return 0
    REGISTRY.write_text(json.dumps(updated, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"Updated {len(updated)} artifacts")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
