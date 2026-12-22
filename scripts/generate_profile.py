"""Generate the public GitHub profile and original SVGs from the shared registry.

No network access, private sources, third-party counters or random values are used.
Run from any working directory: python scripts/generate_profile.py
"""
from __future__ import annotations

import argparse
import html
import json
import math
from pathlib import Path
import textwrap

ROOT = Path(__file__).resolve().parents[1]
ESC = html.escape
PALETTE = {"bg": "#fbfaf7", "surface": "#ffffff", "ink": "#16150f", "muted": "#55524a", "line": "#e2ddd1", "blue": "#1d4ed8", "teal": "#10635c", "violet": "#6a3fbf"}


def load(root: Path, name: str):
    return json.loads((root / "data" / f"{name}.json").read_text(encoding="utf-8"))


def wrap(value: str, width: int = 75) -> list[str]:
    return textwrap.wrap(str(value), width=width, break_long_words=False, break_on_hyphens=False) or [""]


def text(x, y, value, size=18, color="ink", weight=400, family="sans", **attrs):
    if family == "mono":
        font = "'Courier New',monospace"
    elif family == "serif":
        font = "Georgia,'Times New Roman',serif"
    else:
        font = "'Segoe UI',Arial,sans-serif"
    extra = " ".join(f'{k.replace("_", "-")}="{ESC(str(v))}"' for k, v in attrs.items())
    return f'<text x="{x}" y="{y}" font-family="{font}" font-size="{size}" font-weight="{weight}" fill="{PALETTE.get(color, color)}" {extra}>{ESC(str(value))}</text>'


def lines(x, y, value, width=75, size=18, line_height=27, color="ink", weight=400, family="sans"):
    return "".join(text(x, y + i * line_height, v, size, color, weight, family) for i, v in enumerate(wrap(value, width)))


def canvas(title, description, body, height=300, dark=False):
    # Each SVG is a standalone, script-free document, with a static resting state.
    bg, ink, muted, border = ("#12120f", "#f4f1e8", "#b4afa1", "#33322a") if dark else (PALETTE["bg"], PALETTE["ink"], PALETTE["muted"], PALETTE["line"])
    body = body.replace(PALETTE["ink"], ink).replace(PALETTE["muted"], muted).replace(PALETTE["line"], border)
    if dark:
        body = body.replace(PALETTE["blue"], "#9fbbff").replace(PALETTE["teal"], "#6fd0c1").replace(PALETTE["violet"], "#bda4f7").replace(PALETTE["surface"], "#191913")
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="{height}" viewBox="0 0 1200 {height}" role="img" aria-labelledby="title description">
<title id="title">{ESC(title)}</title><desc id="description">{ESC(description)}</desc>
<defs><pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="{border}" stroke-width="0.6"/></pattern></defs>
<style>.flow{{stroke-dasharray:9 12;animation:flow 7s linear infinite}}.breath{{animation:breath 5s ease-in-out infinite}}@keyframes flow{{to{{stroke-dashoffset:-126}}}}@keyframes breath{{0%,100%{{opacity:.45}}50%{{opacity:1}}}}@media(prefers-reduced-motion:reduce){{*{{animation:none!important}}}}</style>
<rect width="1200" height="{height}" rx="14" fill="{bg}"/><rect width="1200" height="{height}" rx="14" fill="url(#grid)" opacity=".52"/>
{body}<path d="M28 {height-1}H1172" stroke="{border}"/></svg>'''


MONTHS = ("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December")


def friendly_graduation(value: str) -> str:
    """Render an ISO YYYY-MM value as a human month-year for public display."""
    try:
        year, month = value.split("-")
        return f"{MONTHS[int(month) - 1]} {year}"
    except (ValueError, IndexError):
        return value


def label(value, y=38):
    return text(38, y, value.upper(), 12, "blue", 600, "mono", letter_spacing="2")


def header(title, subtitle, height=130):
    return canvas(title, subtitle, label("Research / Data / Evidence") + text(38, 82, title, 34, weight=500, family="serif") + text(1160, 82, subtitle, 13, "muted", family="mono", text_anchor="end"), height)


def render_assets(root: Path, data: dict):
    out = root / "assets" / "github"
    out.mkdir(parents=True, exist_ok=True)
    p, identity = data["profile"], data["research_identity"]
    assets = {}
    mesh = []
    # The surface is abstract visual branding, not fitted empirical financial data.
    for axis in range(2):
        for a in range(-6, 7):
            points = []
            for b in range(-60, 61):
                x, y = (a / 2, b / 20) if axis == 0 else (b / 20, a / 2)
                z = math.sin(x * .9) * math.cos(y * .7)
                points.append(f'{925 + (x-y)*25:.1f},{177 + (x+y)*10-z*34:.1f}')
            mesh.append(f'<polyline points="{" ".join(points)}" fill="none" stroke="{PALETTE["blue"]}" stroke-width="1" opacity=".45"/>')
    hero = label("Nicholas / Luong Minh Quan") + text(38, 109, "Turning data", 58, weight=400, family="serif") + text(38, 174, "into evidence.", 58, "blue", 400, "serif") + text(40, 220, p["nativeName"] + " · Hanoi, Vietnam", 19, "muted") + text(40, 272, "DATA ENGINEERING / TRUSTWORTHY ML / FINANCIAL DATA SCIENCE", 12, "muted", family="mono", letter_spacing="1")
    hero += "".join(mesh) + '<circle class="breath" cx="925" cy="177" r="8" fill="#087f76"/>' + text(925, 291, "ABSTRACT RESEARCH LANDSCAPE", 11, "muted", family="mono", text_anchor="middle")
    for dark in (False, True):
        assets[f'hero-{"dark" if dark else "light"}.svg'] = canvas(p["name"] + " — Turning data into evidence", "Original abstract computational surface. No empirical results are depicted.", hero, 332, dark)
    ident = label("Research identity") + lines(38, 91, identity["title"], 56, 37, 46, weight=400, family="serif") + lines(38, 199, identity["subtitle"], 95, 19, color="muted")
    stages = ["Temporal integrity", "Statistical learning", "Forecast evaluation", "Transferability"]
    for i, stage in enumerate(stages):
        x = 40 + i * 291
        ident += f'<circle cx="{x+8}" cy="276" r="5" fill="{PALETTE["teal"]}"/>' + text(x, 313, stage, 17, weight=600)
        if i < 3:
            ident += f'<path class="flow" d="M{x+25} 276H{x+269}" stroke="{PALETTE["blue"]}" stroke-width="1.5"/>'
    assets["research-identity.svg"] = canvas(identity["title"], identity["subtitle"], ident, 350)

    body = label("Three enduring scientific foundations")
    for i, pillar in enumerate(data["research_pillars"]):
        x = 38 + i * 394
        color = ["blue", "teal", "violet"][i]
        body += text(x, 94, pillar["id"], 40, color, 600)
        body += lines(x, 139, pillar["title"], 29, 23, 30, weight=600)
        body += lines(x, 250, pillar["question"], 42, 15, 23, "muted")
        body += f'<path d="M{x} 207H{x+347}" stroke="{PALETTE[color]}" stroke-width="2"/>'
    assets["research-pillars.svg"] = canvas("Three research pillars", "Temporal data integrity; forecast reliability; cross-market generalization. Full descriptions follow in accessible text.", body, 402)

    body = label("Four interconnected methodological tracks")
    for i, track in enumerate(data["research_tracks"]):
        y = 92 + i * 102
        body += text(38, y, track["id"], 32, "blue", 600) + text(94, y-3, track["title"], 23, weight=600)
        body += lines(94, y+28, track["positioning"], 105, 15, 22, "muted")
        body += f'<path d="M38 {y+62}H1162" stroke="{PALETTE["line"]}"/>'
    assets["research-tracks.svg"] = canvas("Four research tracks", "Current development priority D, A, B, C is separate from demonstrated expertise.", body + text(38, 511, "DEVELOPMENT PRIORITY  D → A → B → C  /  QUALITATIVE, NOT A COMPETENCY SCORE", 12, "muted", family="mono"), 548)

    body = label("Research alignment / Qualitative relationships")
    for i, pillar in enumerate(data["research_pillars"]):
        body += text(475 + 240*i, 91, pillar["id"], 18, "blue", 600)
    for i, row in enumerate(data["research_alignment"]):
        y = 151 + i * 72
        track = next(t for t in data["research_tracks"] if t["id"] == row["track"])
        body += text(38, y, "Track " + row["track"], 21, weight=600) + text(140, y, track["shortTitle"], 15, "muted")
        for j, pillar in enumerate(data["research_pillars"]):
            value = row[pillar["id"]]
            body += text(475 + 240*j, y, value, 18, "teal" if value == "Primary" else "muted", 600 if value == "Primary" else 400)
        body += f'<path d="M38 {y+26}H1162" stroke="{PALETTE["line"]}"/>'
    assets["research-alignment.svg"] = canvas("Research alignment matrix", "Qualitative alignment categories: Primary, Secondary, Supporting. Accessible matrix follows in the README.", body, 428)

    body = label("Intellectual progression / An undated research roadmap")
    for i, stage in enumerate(data["research_progression"]):
        y = 96 + i*86
        body += f'<circle cx="58" cy="{y-8}" r="18" fill="{PALETTE["surface"]}" stroke="{PALETTE["blue"]}"/>' + text(58, y-3, f"{i+1:02}", 12, "blue", 600, "mono", text_anchor="middle")
        if i < 4:
            body += f'<path class="flow" d="M58 {y+12}V{y+58}" stroke="{PALETTE["blue"]}"/>'
        body += text(98, y, stage["title"], 23, weight=600) + text(98, y+29, " · ".join(stage["themes"]), 15, "muted")
    assets["research-progression.svg"] = canvas("Research progression", "Research roadmap rather than claims of completed stages or dated achievements.", body, 498)
    assets["publications-header.svg"] = header("Publications & research records", "ACCEPTANCE ≠ PROCEEDINGS PUBLICATION")
    for i, pub in enumerate((p for p in data["publications"] if p["publicVisibility"]), 1):
        title_lines = wrap(pub["title"], 78)
        title_bottom = 99 + (len(title_lines)-1)*32
        height = title_bottom+143
        body = label(f'{pub["year"]} / {pub["venueShort"]} / {pub["contributionRole"]}')
        body += lines(38, 99, pub["title"], 78, 26, 32, weight=600)
        body += text(38, title_bottom+43, pub.get("acceptanceDescription", "Accepted").upper() + (" · PRESENTED" + (" · IN TENTATIVE PROCEEDINGS" if pub.get("proceedingsStatus") == "tentative" else "") if pub["presentationStatus"] == "presented" else ""), 13, "teal", 600, "mono")
        body += text(38, title_bottom+75, " / ".join(pub["pillars"]) + "  ·  Tracks " + ", ".join(pub["tracks"]), 14, "muted", family="mono")
        assets[f"publication-{i:02}.svg"] = canvas(pub["title"], f'{pub["contributionRole"]}; {pub.get("acceptanceDescription", "Accepted")}.', body, height)
    body = label("Technical stack / Demonstrated toolkit")
    y = 89
    for skill in data["skills"]:
        body += text(38, y, skill["category"], 21, weight=600)
        entries = wrap(" · ".join(skill["items"]), 110)
        for j, entry in enumerate(entries):
            body += text(38, y+31+j*26, entry, 16, "muted")
        y += 81+(len(entries)-1)*26
    assets["tech-stack.svg"] = canvas("Technical stack", "Technical skills across the research workflow.", body, y+20)
    body = label("Research infrastructure / From observations to evidence")
    pipeline = ["Data sources", "Temporal contracts", "Canonical records", "Information-set validation", "Reproducible evidence"]
    for i, stage in enumerate(pipeline):
        y = 93+i*71
        body += text(40, y, f"{i+1:02}", 16, "blue", 600, "mono") + text(96, y, stage, 24, weight=600)
        body += f'<path class="flow" d="M610 {y-7}H1140" stroke="{PALETTE["teal"]}"/>'
    body += text(38, 461, "TECHNICAL ARCHITECTURE / NO EMPIRICAL PERFORMANCE CLAIMS", 12, "muted", family="mono")
    assets["research-infrastructure.svg"] = canvas("Research infrastructure", "Conceptual architecture showing the route from data sources through temporal validation to reproducible evidence.", body, 493)
    body = label("Academic background / Two complementary degrees")
    y = 98
    for degree in data["education"]:
        body += text(38, y, degree["abbreviation"], 34, "blue", 400, "serif")
        body += text(195, y-5, degree["institution"], 24, weight=500, family="serif")
        body += text(195, y+30, degree["degree"], 19, "muted")
        detail = degree.get("faculty") or degree.get("specialization")
        if detail:
            body += text(195, y+60, detail, 18, "muted")
        body += text(195, y+89, "Expected graduation: " + friendly_graduation(degree["expectedGraduation"]), 17, "muted")
        body += text(195, y+123, "Relevant Coursework", 18, weight=600)
        for index, course in enumerate(degree["coursework"]):
            row, column = divmod(index, 3)
            body += text(195+column*325, y+153+row*27, data["coursework"][course], 17, "muted")
        y += 198 + ((len(degree["coursework"]) + 2) // 3 - 1) * 27
    assets["academic-background.svg"] = canvas("PTIT and NEU education", "Undergraduate education; expected graduation dates are not completed degrees.", body, y+5)
    assets["footer.svg"] = canvas("Turning data into evidence", "Data integrity before model complexity. Reproducibility before publication.", label("Nicholas / Luong Minh Quan") + text(38, 100, "Scientific evidence before novelty claims.", 34, weight=400, family="serif") + text(38, 143, "TEMPORALLY VALID. REPRODUCIBLE. STATISTICALLY RELIABLE. TRANSFERABLE.", 12, "muted", family="mono", letter_spacing="1"), 180)
    for name, content in assets.items():
        (out / name).write_text(content, encoding="utf-8", newline="\n")
    return len(assets)


def render_readme(root: Path, data: dict):
    p, ri = data["profile"], data["research_identity"]
    site = f'https://{p["username"]}.github.io/{p["username"]}/'
    pubs = [x for x in data["publications"] if x["publicVisibility"]]
    accepted = sum(x["acceptanceStatus"] == "accepted" for x in pubs)
    first = sum(x["acceptanceStatus"] == "accepted" and x["ownerAuthorPosition"] == 1 for x in pubs)
    md = ["<!-- Generated by scripts/generate_profile.py. Edit data/*.json, then rebuild. -->", "", '<picture><source media="(prefers-color-scheme: dark)" srcset="assets/github/hero-dark.svg"><img src="assets/github/hero-light.svg" alt="Luong Minh Quan — Turning data into evidence. An abstract computational landscape." width="1200"></picture>', "", f'# {p["name"]} — {p["nativeName"]}', "", f'**{p["professionalIdentity"]}**', "", f'[Academic website]({site}) · [Academic CV]({site}cv/) · [Research statement]({site}research/statement/) · [LinkedIn](https://linkedin.com/in/minhquanluong) · [Email](mailto:{p["email"]})', "", "## About me", "", p["introduction"], "", p["summary"], "", f'Based in {p["location"]}. Preferred name: **{p["preferredName"]}**.', "", "## Research identity", "", "![Research identity and conceptual flow from temporal integrity to transferability](assets/github/research-identity.svg)", "", f'**{ri["title"]}**', "", ri["subtitle"], "", "### Central research question", "", "> " + ri["question"], "", "My work investigates the conditions under which financial machine learning evidence can be considered temporally valid, reproducible, statistically reliable, and transferable.", "", "| Complementary discipline | Contribution to the research program |", "|---|---|"]
    for d in ri["disciplines"]:
        md.append(f'| {d["name"]} | {d["contribution"]} |')
    md += ["", "## Research pillars", "", "![Three research pillars: temporal data integrity, forecast reliability, cross-market generalization](assets/github/research-pillars.svg)", ""]
    for pillar in data["research_pillars"]:
        md += [f'### {pillar["id"]} — {pillar["title"]}', "", pillar["question"], "", " · ".join(pillar["themes"]), ""]
    md += ["## Research tracks", "", "![Four methodological research tracks with evidence-aware positioning](assets/github/research-tracks.svg)", "", "Research development priority: **D → A → B → C**. This is a development agenda, not a ranking of demonstrated expertise.", ""]
    for track in data["research_tracks"]:
        md += [f'### Track {track["id"]} — {track["title"]}', "", f'**{track["positioning"]}**', "", track["status"], "", track["question"], "", " · ".join(track["themes"]), "", f'Representative direction: {track["direction"]}', "", "Literature anchors: " + "; ".join(track["anchors"]) + ". These are intellectual references, not collaborators, supervisors, or affiliations.", ""]
    md += ["## Research alignment", "", "![Qualitative research alignment matrix](assets/github/research-alignment.svg)", "", "| Research track | P1: Temporal integrity | P2: Forecast reliability | P3: Cross-market generalization |", "|---|---|---|---|"]
    for row in data["research_alignment"]:
        track = next(t for t in data["research_tracks"] if t["id"] == row["track"])
        md.append(f'| {row["track"]} — {track["shortTitle"]} | {row["P1"]} | {row["P2"]} | {row["P3"]} |')
    md += ["", "Primary, Secondary and Supporting are qualitative research-design categories.", "", "## Selected research projects", ""]
    for project in data["projects"]:
        if not project["publicVisibility"] or "Financial Research" not in project.get("classifications", []):
            continue
        md += [f'### [{project["title"]}]({site}projects/{project["slug"]}/)', "", f'**{project["status"]}** · {project["category"]}', "", project["summary"], ""]
        if project["scope"]:
            md += ["Scope: " + "; ".join(project["scope"]) + ".", ""]
        md += ["Limitations: " + " ".join(project["limitations"]), "", "Availability: " + project["availability"], ""]
    from generate_engineering import profile_sections
    md += profile_sections(root, data, site)
    md += ["## Publications and working papers", "", "![Publication records, with acceptance distinguished from proceedings publication](assets/github/publications-header.svg)", "", f'**{accepted} accepted conference research records in 2026; {first} first-author accepted records.**', "", "Accepted conference research and presentation status.", ""]
    for i, pub in enumerate(pubs, 1):
        authors = "; ".join(pub["authors"]) if pub["authors"] else ""
        md += [f'<a href="{site}publications/#{pub["id"]}"><img src="assets/github/publication-{i:02}.svg" alt="{ESC(pub["title"])} — accepted research record" width="1200"></a>', "", f'### {pub["title"]}', "", authors, "", f'**{pub["contributionRole"]}** · {pub["venue"]} · {pub["year"]}', "", pub.get("acceptanceDescription", "Accepted") + (". " + " · ".join(__import__("generate_v44").presented_parts(pub)) + "." if pub["presentationStatus"] == "presented" else "."), ""]
        if pub.get("presentationStatus") == "scheduled":
            from datetime import date
            scheduled = date.fromisoformat(pub["presentationDate"]).strftime("%B %d, %Y").replace(" 0", " ") if pub.get("presentationDate") else pub.get("presentationSchedule", "")
            md += ["Presentation scheduled" + (": " + scheduled if scheduled else "") + ".", ""]
        if pub.get("summary"):
            md += [pub["summary"], ""]
        md += [f'Research alignment: {", ".join(pub["pillars"])} · Tracks {", ".join(pub["tracks"])}.', ""]
    md += [f'[Search and filter the publication library]({site}publications/).', "", "## Research software and data infrastructure", "", "![Conceptual research infrastructure architecture](assets/github/research-infrastructure.svg)", "", "Data sources → Ingestion → Temporal contracts → Quality gates → Canonical records → Information-set validation → ML benchmark → Reproducible evidence.", "", "This is a technical architecture, not an empirical performance visualization.", "", "## Research agenda and progression", "", "![Undated intellectual progression from empirical financial ML to trustworthy financial learning systems](assets/github/research-progression.svg)", "", "This progression is an intellectual roadmap. Prospective stages are not dated accomplishments.", "", "| Research direction | Current status |", "|---|---|"]
    for agenda in data["research_agenda"]:
        md += [f'| {agenda["title"]} | {agenda["status"]} |']
    md += ["", "Research candidates are proposed investigations, not completed contributions or verified novelty claims. Closed and deferred directions remain visible to avoid selective reporting.", "", "## Technical stack", "", "![Technical research toolkit](assets/github/tech-stack.svg)", ""]
    for skill in data["skills"]:
        md += [f'**{skill["category"]}:** ' + ", ".join(skill["items"]), ""]
    md += ["## Academic background", "", "![Both undergraduate degrees: PTIT and NEU](assets/github/academic-background.svg)", ""]
    for degree in data["education"]:
        md += [f'### {degree["institution"]} — {degree["abbreviation"]}', "", degree["degree"], ""]
        for detail in (degree.get("faculty"), degree.get("specialization")):
            if detail:
                md += [detail, ""]
        md += ["Expected graduation: " + friendly_graduation(degree["expectedGraduation"]), ""]
        if degree["coursework"]:
            md += ["**Relevant Coursework**", "", ", ".join(data["coursework"][key] for key in degree["coursework"]) + ".", ""]
    md += ["## Professional experience, research and leadership", ""]
    for exp in data["experience"]:
        md += [f'### {exp["title"]}', "", f'{exp["organization"]} · {exp["period"]}', ""]
        md += ["- " + r for r in exp["responsibilities"]]
        md += [""]
        if exp.get("statusNote"):
            md += [exp["statusNote"], ""]
    md += ["### Research affiliations", ""]
    for aff in data["affiliations"]:
        md += [f'**{aff["title"]} — {aff["organization"]}** · {aff["period"]}', "", aff["description"], ""]
    md += ["### Languages and qualifications", ""]
    for language in ("Vietnamese", "English", "French"):
        items = [c["qualification"] + (f' ({c["year"]})' if c.get("year") else "") for c in data["certifications"] if c["language"] == language]
        md += [f'- **{language}:** ' + "; ".join(items)]
    md += ["", "## Research principles", ""]
    md += [f'{i}. {v}' for i, v in enumerate(data["research_principles"], 1)]
    md += ["", "## Academic direction", "", p["academicDirection"], "", "## GitHub activity", "", f'[View public repositories and contribution activity](https://github.com/{p["username"]}?tab=repositories)', "", "## Contact and academic links", ""]
    md += [f'- [{link["label"]}]({link["url"]})' for link in data["links"]]
    md += ["", "![Scientific evidence before novelty claims](assets/github/footer.svg)", "", "---", "", f'Academic website: [{site}]({site})', ""]
    (root / "README.md").write_text("\n".join(md), encoding="utf-8", newline="\n")


def generate(root=ROOT):
    names = ["profile", "research_identity", "research_pillars", "research_tracks", "research_alignment", "research_progression", "publications", "projects", "education", "coursework", "experience", "affiliations", "skills", "certifications", "links", "research_agenda", "research_principles"]
    data = {name: load(root, name) for name in names}
    count = render_assets(root, data)
    from generate_engineering import generate_engineering
    count += generate_engineering(root, data)
    render_readme(root, data)
    from generate_v44 import generate_v44
    generate_v44(root, data)
    from generate_localized import generate_localized
    generate_localized(root, data)
    count = len(list((root/'assets/github').glob('*.svg'))) + len(list((root/'public/projects').rglob('*.svg')))
    print(f"Generated README.md and README.vi.md with {count} localized SVG files from the public registry")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=ROOT, help="Project root; useful for isolated consistency tests")
    generate(parser.parse_args().root)
