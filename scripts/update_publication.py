"""Record official publication metadata for one paper.

Nothing is looked up or guessed. Copy the values from the official record, and
pass that record's exact title and first author so a wrong paper cannot be updated.

    python scripts/update_publication.py --id paper-04 \
        --title "<exact official title>" --first-author "<first author as printed>" \
        --doi 10.1109/EXAMPLE --url https://... --pages 1-6 --date 2027-03-01

Writes nothing without --apply.
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = ROOT / "data" / "publications.json"


def normalise(value: str) -> str:
    return re.sub(r"\W+", " ", value.casefold()).strip()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--id", required=True)
    parser.add_argument("--title", required=True, help="title exactly as the official record prints it")
    parser.add_argument("--first-author", required=True)
    parser.add_argument("--doi")
    parser.add_argument("--url", required=True, help="official publisher record")
    parser.add_argument("--pages")
    parser.add_argument("--date", required=True, help="publication date, YYYY-MM-DD")
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()

    records = json.loads(REGISTRY.read_text(encoding="utf-8"))
    record = next((r for r in records if r["id"] == args.id), None)
    if record is None:
        parser.error(f"no publication with id {args.id}")
    if normalise(record["title"]) != normalise(args.title):
        parser.error(f"title does not match the registry:\n  registry: {record['title']}")
    if sorted(normalise(record["authors"][0]).split()) != sorted(normalise(args.first_author).split()):
        parser.error(f"first author does not match the registry: {record['authors'][0]}")
    if args.doi and not re.fullmatch(r"10\.\d{4,9}/\S+", args.doi):
        parser.error("that is not a DOI")
    if not args.url.startswith("https://"):
        parser.error("--url must be an https address")
    if args.pages and not re.fullmatch(r"\d+-\d+", args.pages):
        parser.error("--pages must look like 1-6")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.date):
        parser.error("--date must be YYYY-MM-DD")

    changes = {"publicationStatus": "published", "proceedingsStatus": "published", "publicationDate": args.date,
               "officialUrl": args.url, "doi": args.doi, "pageRange": args.pages}
    for key, value in changes.items():
        print(f"{key}: {record.get(key)!r} -> {value!r}")
    if not args.apply:
        print("Dry run. Add --apply to write.")
        return 0
    record.update(changes)
    REGISTRY.write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print("Written. Next: see docs/RESEARCH-LIBRARY.md, 'After changing publication data'.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
