"""Shared README block for academic distinctions, built from the registries."""
from __future__ import annotations

import html
import json
from pathlib import Path


def _load(root: Path, name: str):
    return json.loads((root / "data" / f"{name}.json").read_text(encoding="utf-8"))


def distinction_block(root: Path, site: str, lang: str) -> list[str]:
    if not (root / "data" / "awards.json").is_file():
        return []
    publications = {p["id"]: p for p in _load(root, "publications")}
    conferences = {c["id"]: c for c in _load(root, "conferences")}
    artifacts = [a for a in _load(root, "artifacts") if a["sharing"]["status"] == "established"]
    vi = lang == "vi"
    prefix = site + ("vi/" if vi else "")
    rows = ["## " + ("Thành tích học thuật nổi bật" if vi else "Selected academic distinction"), ""]
    for award in _load(root, "awards"):
        paper = publications[award["publicationId"]]
        acronym = conferences[award["conferenceId"]]["acronym"]
        preview = next((a["image"][0]["path"] for a in artifacts if a.get("role") == "award-featured"), None)
        if preview:
            alt = next(a["alt"][lang] for a in artifacts if a.get("role") == "award-featured")
            rows += [f'<a href="{prefix}awards/#{award["id"]}"><img src="public/{preview}" alt="{html.escape(alt)}" width="480"></a>', ""]
        authors = ("; ".join(award["recipients"]))
        rows += [
            f'**{award["title"][lang]} — {acronym}** · {award["location"][lang]} · ' + ("30/12/2026" if vi else "December 30, 2026"),
            "",
            f'*{paper["title"]}* — {authors}. {award["ownerRole"][lang]}.',
            "",
            " · ".join([
                f'[{"Chi tiết giải thưởng" if vi else "Award and certificate"}]({prefix}awards/)',
                f'[{"Hồ sơ nghiên cứu" if vi else "Research record"}]({prefix}publications/{paper["slug"]}/)',
                f'[{"Thư viện nghiên cứu" if vi else "Research library"}]({prefix}publications/)',
                f'[{"Lưu trữ hội nghị" if vi else "Conference archive"}]({prefix}conferences/)',
                f'[{"Thư viện minh chứng" if vi else "Academic gallery"}]({prefix}gallery/)',
            ]),
            "",
        ]
    return rows


def insert_distinction(md: list[str], root: Path, site: str, lang: str) -> list[str]:
    """Place the block ahead of the first second-level heading."""
    at = next((i for i, line in enumerate(md) if line.startswith("## ")), len(md))
    md[at:at] = distinction_block(root, site, lang)
    return md
