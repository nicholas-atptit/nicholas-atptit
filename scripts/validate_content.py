"""Validate the public academic registry without external dependencies.

Use --data-dir to test an isolated registry; the real source is never mutated.
The baseline checks are owner-approved content constraints, not proof of the
underlying academic claims. Unknown metadata must remain explicitly unknown.
"""
from __future__ import annotations

import argparse
from datetime import date
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
APPROVED_ALIGNMENT = {
    "A": {"P1": "Supporting", "P2": "Primary", "P3": "Secondary"},
    "B": {"P1": "Supporting", "P2": "Primary", "P3": "Primary"},
    "C": {"P1": "Primary", "P2": "Primary", "P3": "Secondary"},
    "D": {"P1": "Primary", "P2": "Primary", "P3": "Secondary"},
}
IDENTITY = "Trustworthy Data-Centric Machine Learning for Financial Markets"
SUBTITLE = "Point-in-Time Data Integrity, Forecast Reliability, and Cross-Market Generalization."
PRINCIPLES = [
    "Data integrity before model complexity.",
    "Point-in-time validity before performance claims.",
    "Statistical validity before empirical interpretation.",
    "Reproducibility before publication.",
    "Scientific evidence before novelty claims.",
]
REQUIRED_SKILLS = {
    "Python", "SQL", "C++", "pandas", "NumPy", "scikit-learn", "Data Cleaning",
    "Exploratory Data Analysis", "Statistical Testing", "PostgreSQL", "FastAPI",
    "Redis", "Docker", "Git", "GitHub", "API Ingestion", "Data Validation",
    "Reproducible Data Pipelines", "Automated Testing", "LightGBM", "XGBoost",
    "Classification", "Regression", "Ensembles", "Walk-Forward Validation",
    "Benchmark Design", "Model Diagnostics", "OLS", "Fixed Effects",
    "Difference-in-Differences", "IV/2SLS", "Empirical Research Design",
    "Paired Comparisons", "Statistical Inference", "Reproducibility",
    "Jupyter Notebook", "Visual Studio Code",
}
PUB_STATUSES = {"submitted", "under-review", "accepted", "presented", "published", "working-paper", "research-candidate"}
PRESENTATION_STATUSES = {"presented", "scheduled", "unconfirmed", "not-scheduled", "not-applicable"}
AUTHOR_ROLES = {"First Author", "Second Author", "Second Author · Co-lead · Corresponding Author", "Co-author", "Corresponding Author"}
SENSITIVE = re.compile(r"(?i)(?:-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|github_pat_[A-Za-z0-9_]{15,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[A-Z0-9]{16}|(?:api[_-]?key|access[_-]?token|password)\s*[\"']?\s*[:=]\s*[\"'][^\"']{8,})")
PHONE = re.compile(r"(?<![\w.])(?:\+84[ .-]?|0)(?:\d[ .-]?){8,10}(?!\d)")
# Implementation-process commentary that must stay out of visitor-facing academic copy.
PROCESS_LEAK = re.compile(
    r"(?i)(?:as recorded in the (?:october )?2026 cv|owner-supplied|owner-reported|not supplied|"
    r"pending verification|subject to (?:source )?verification|no subsequent activity record|"
    r"no later employment record|primary verification|requires confirmation|"
    r"content audit|this workspace|not independently (?:confirmed|verified)|"
    r"certificate documents|transcribed from the cv|\bdelf\b)"
)


def validate(data_dir: Path, as_of: date) -> tuple[list[str], dict[str, int]]:
    errors: list[str] = []
    data: dict = {}

    def require(condition: bool, message: str) -> None:
        if not condition:
            errors.append(message)

    def load(name: str, kind: type) -> object:
        try:
            value = json.loads((data_dir / f"{name}.json").read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            errors.append(f"{name}: cannot read valid JSON ({type(exc).__name__})")
            return {} if kind is dict else []
        require(isinstance(value, kind), f"{name}: expected {kind.__name__}")
        return value if isinstance(value, kind) else ({} if kind is dict else [])

    for name in ("profile", "research_identity", "coursework"):
        data[name] = load(name, dict)
    for name in ("education", "experience", "affiliations", "publications", "projects", "research_pillars", "research_tracks", "research_alignment", "research_agenda", "research_progression", "research_principles", "skills", "certifications", "links"):
        data[name] = load(name, list)

    def text_fields(record: dict, fields: tuple[str, ...], where: str) -> None:
        for field in fields:
            value = record.get(field)
            if value is None:
                continue  # optional reader-facing note explicitly omitted
            require(isinstance(value, str) and bool(value.strip()), f"{where}.{field}: nonempty string required")

    def list_fields(record: dict, fields: tuple[str, ...], where: str) -> None:
        for field in fields:
            value = record.get(field)
            require(isinstance(value, list) and all(isinstance(x, str) and x.strip() for x in value), f"{where}.{field}: string array required")

    record_groups = ("education", "experience", "affiliations", "publications", "projects", "research_pillars", "research_tracks", "research_agenda", "research_progression")
    seen_ids: set[str] = set()
    for group in record_groups:
        ids: set[str] = set()
        for i, rec in enumerate(data[group]):
            where = f"{group}[{i}]"
            require(isinstance(rec, dict), f"{where}: object required")
            if not isinstance(rec, dict):
                continue
            text_fields(rec, ("id",), where)
            identifier = rec.get("id")
            if isinstance(identifier, str):
                require(identifier not in ids, f"{group}: duplicate record ID {identifier}")
                require(identifier not in seen_ids, f"Registry: duplicate stable ID {identifier}")
                ids.add(identifier)
                seen_ids.add(identifier)
        # Keep later validation robust even after malformed array input.
        data[group] = [r for r in data[group] if isinstance(r, dict)]

    profile = data["profile"]
    text_fields(profile, ("name", "nativeName", "preferredName", "username", "location", "email", "introduction", "summary", "professionalIdentity", "tagline", "academicDirection", "cvProfile"), "profile")
    require(profile.get("name") == "Luong Minh Quan", "Owner name must be preserved")
    require(profile.get("nativeName") == "Lương Minh Quân", "Vietnamese name must be preserved")
    require(profile.get("username") == "nicholas-atptit", "GitHub username mismatch")
    require(profile.get("email") == "luongminhquan.working.research@gmail.com", "Professional email mismatch")
    require(profile.get("tagline") == "Turning data into evidence.", "Approved tagline mismatch")
    identity = data["research_identity"]
    text_fields(identity, ("title", "subtitle", "question"), "research_identity")
    require(identity.get("title") == IDENTITY, "Full research identity mismatch")
    require(identity.get("subtitle") == SUBTITLE, "Research subtitle mismatch")
    require(len(identity.get("disciplines", [])) == 5, "Five interdisciplinary contributions are required")

    def index(group: str) -> dict:
        return {r.get("id"): r for r in data[group] if isinstance(r.get("id"), str)}

    pillars, tracks, pubs, projects = (index(x) for x in ("research_pillars", "research_tracks", "publications", "projects"))
    require(set(pillars) == {"P1", "P2", "P3"}, "Exactly the three approved research pillars are required")
    require(set(tracks) == {"A", "B", "C", "D"}, "Exactly the four approved research tracks are required")
    for rec in data["research_pillars"]:
        text_fields(rec, ("title", "shortTitle", "question", "color"), f"pillar {rec.get('id')}")
        list_fields(rec, ("themes", "relatedPublications", "relatedProjects"), f"pillar {rec.get('id')}")
    for rec in data["research_tracks"]:
        text_fields(rec, ("title", "shortTitle", "question", "positioning", "status", "direction"), f"track {rec.get('id')}")
        list_fields(rec, ("themes", "anchors"), f"track {rec.get('id')}")
    require("long-term" in str(tracks.get("C", {}).get("positioning", "")).lower(), "Track C must retain prospective positioning")
    require("developing" in str(tracks.get("A", {}).get("positioning", "")).lower(), "Track A must retain developing positioning")
    rows = data["research_alignment"]
    require(all(isinstance(r, dict) for r in rows), "Alignment rows must be objects")
    actual = {r.get("track"): {p: r.get(p) for p in ("P1", "P2", "P3")} for r in rows if isinstance(r, dict)}
    require(len(rows) == 4 and actual == APPROVED_ALIGNMENT, "Research alignment must exactly match approved qualitative categories")
    require(data["research_principles"] == PRINCIPLES, "All five approved research principles must be retained")
    require(len(data["research_progression"]) == 5, "Five intellectual progression stages required")
    for rec in data["research_progression"]:
        require(not any(k in rec for k in ("date", "year", "completedDate")), "Do not invent dates for the intellectual progression")

    education = index("education")
    require({"ptit", "neu"} <= set(education), "Both PTIT and NEU enrollment records must be retained")
    for key, degree, graduation in (("ptit", "Bachelor of Engineering in Data Engineering", "2029-06"), ("neu", "Bachelor of Banking and Finance", "2027-09")):
        require(key in education, f"Required degree missing: {key}")
        require(education.get(key, {}).get("degree") == degree, f"Preserve the {key} degree")
        require(education.get(key, {}).get("expectedGraduation") == graduation, f"Preserve expected graduation for {key}")
    require(education.get("neu", {}).get("specialization") == "Financial Technology and Digital Banking", "NEU specialization missing")
    require(education.get("ptit", {}).get("faculty") == "Faculty of Telecommunications 1", "PTIT faculty missing")
    required_courses = {
        "ptit": {"data-structures-algorithms", "database-systems", "object-oriented-programming",
                 "operating-systems", "cloud-computing", "probability-statistics"},
        "neu": {"econometrics", "statistical-analysis", "microeconomics", "macroeconomics", "financial-management", "financial-accounting"},
    }
    # Owner-confirmed (V4.7.4): these two subjects belong to PTIT only and must never appear under NEU.
    require(not ({"database-systems", "data-structures-algorithms"} & set(education.get("neu", {}).get("coursework", []))), "NEU must not list Database Systems or Data Structures and Algorithms")
    require({"database-systems", "data-structures-algorithms"} <= set(education.get("ptit", {}).get("coursework", [])), "PTIT must retain Database Systems and Data Structures and Algorithms")
    for course, label in data["coursework"].items():
        require(bool(re.fullmatch(r"[a-z]+(?:-[a-z]+)*", course)), f"Invalid coursework ID: {course}")
        require(isinstance(label, str) and bool(label.strip()), f"Coursework needs an English display name: {course}")
    for institution, required in required_courses.items():
        record = education.get(institution, {})
        list_fields(record, ("coursework",), institution)
        items = record.get("coursework")
        if not isinstance(items, list) or not all(isinstance(item, str) for item in items):
            continue
        require(len(items) == len(set(items)), f"Duplicate coursework entry for {institution}")
        require(required <= set(items) <= set(data["coursework"]), f"Required or recognized coursework missing for {institution}")
    experience = index("experience")
    require({"viettel-global", "independent-research", "research-mentoring", "faculty-youth-union"} <= set(experience), "Required professional, research, mentoring or leadership record missing")
    require(experience.get("viettel-global", {}).get("title") == "Fresher Data Scientist & Financial Engineer", "Preserve the exact Viettel Global title")
    for rec in data["experience"]:
        text_fields(rec, ("title", "organization", "period", "statusNote"), f"experience {rec.get('id')}")
        list_fields(rec, ("responsibilities",), f"experience {rec.get('id')}")
        require(rec.get("category") in {"professional", "research", "mentoring", "leadership"}, f"Invalid experience category: {rec.get('id')}")
    affiliations = index("affiliations")
    require({"datcom", "daisy", "dslab"} <= set(affiliations), "DATCOM, DAISY and DS Lab affiliations must be retained")
    dslab = affiliations.get("dslab", {})
    require(dslab.get("status") == "current" and dslab.get("period") == "December 2026 \u2013 Present" and dslab.get("organization") == "Data Science Lab (DS Lab), PTIT" and dslab.get("title") == "Research Lab Member", "DS Lab must match the owner-confirmed record")
    require(dslab.get("organization") != affiliations.get("daisy", {}).get("organization"), "DS Lab must remain distinct from DAISY Lab")
    require(affiliations.get("daisy", {}).get("status") == "former", "DAISY membership must remain former")
    # Owner-confirmed corrections (supersede the October 2026 CV).
    datcom = affiliations.get("datcom", {})
    require(datcom.get("title") == "Undergraduate Research & Teaching Assistant", "DATCOM title must be Undergraduate Research & Teaching Assistant")
    require(datcom.get("organization") == "National Economics University (NEU)", "DATCOM organization must be National Economics University (NEU)")
    require(datcom.get("period") == "September 2025 \u2013 Present", "DATCOM period must be the owner-confirmed September 2025 \u2013 Present")
    datcom_description = str(datcom.get("description", "")).lower()
    for phrase in ("informal academic mentorship", "risk management lecturer", "teaching-related activities", "datcom lab", "unpaid", "does not constitute formal employment", "official university appointment", "official datcom lab membership"):
        require(phrase in datcom_description, f"DATCOM description must retain accuracy distinction: {phrase}")
    require("research member" not in str(datcom.get("title", "")).lower(), "DATCOM title must not claim Research Member")
    require(affiliations.get("daisy", {}).get("period") == "2025 \u2013 September 2026", "DAISY period must be the owner-confirmed 2025 \u2013 September 2026")
    skills = {x for r in data["skills"] if isinstance(r, dict) for x in r.get("items", []) if isinstance(x, str)}
    require(REQUIRED_SKILLS <= skills, "Original technical skill coverage is incomplete")
    qualifications = {(r.get("language"), r.get("qualification"), r.get("year")) for r in data["certifications"] if isinstance(r, dict)}
    require({("Vietnamese", "Native", None), ("English", "IELTS Academic 8.5", 2025), ("English", "TOEIC 970", 2026), ("French", "DALF C1", 2024)} <= qualifications, "Owner-confirmed languages and qualifications must be preserved")

    def check_iso(value: object, where: str, *, month: bool = False) -> date | None:
        if value is None:
            return None
        try:
            require(isinstance(value, str), f"{where}: ISO date string or null required")
            if not isinstance(value, str):
                return None
            if month:
                require(bool(re.fullmatch(r"\d{4}-\d{2}", value)), f"{where}: YYYY-MM required")
                return date.fromisoformat(value + "-01")
            require(bool(re.fullmatch(r"\d{4}-\d{2}-\d{2}", value)), f"{where}: YYYY-MM-DD required")
            return date.fromisoformat(value)
        except ValueError:
            errors.append(f"{where}: invalid calendar date")
            return None

    for rec in data["education"]:
        check_iso(rec.get("expectedGraduation"), f"{rec.get('id')}.expectedGraduation", month=True)
    titles: set[str] = set()
    for rec in data["publications"]:
        where = f"publication {rec.get('id')}"
        text_fields(rec, ("title", "venue", "venueShort", "contributionRole", "verificationState", "verificationNote", "summary"), where)
        normalized = re.sub(r"\W+", " ", str(rec.get("title", "")).casefold()).strip()
        require(normalized not in titles, f"{where}: duplicate publication title")
        titles.add(normalized)
        require(type(rec.get("year")) is int and 1900 <= rec.get("year", 0) <= as_of.year + 5, f"{where}: valid year required")
        require(rec.get("publicationStatus") in PUB_STATUSES, f"{where}: invalid publication status")
        require(rec.get("acceptanceStatus") in {"submitted", "under-review", "accepted", "rejected", "withdrawn", "unknown"}, f"{where}: invalid acceptance status")
        require(rec.get("presentationStatus") in PRESENTATION_STATUSES, f"{where}: invalid presentation status")
        require(rec.get("contributionRole") in AUTHOR_ROLES, f"{where}: unsupported author role")
        require(type(rec.get("publicVisibility")) is bool, f"{where}: publicVisibility must be boolean")
        list_fields(rec, ("keywords", "pillars", "tracks", "relatedProjects"), where)
        authors = rec.get("authors")
        require(authors is None or (isinstance(authors, list) and bool(authors) and all(isinstance(x, str) and x.strip() for x in authors)), f"{where}: complete authors must be a nonempty string array or null")
        position = rec.get("ownerAuthorPosition")
        require(position is None or (type(position) is int and position > 0), f"{where}: author position must be positive integer or null")
        if rec.get("contributionRole") == "First Author":
            require(position == 1, f"{where}: first-author role must match position")
        if rec.get("contributionRole") == "Second Author":
            require(position == 2, f"{where}: second-author role must match position")
        if isinstance(authors, list) and type(position) is int:
            require(position <= len(authors), f"{where}: owner position outside author list")
            if position <= len(authors):
                # Publications keep their printed name form; one RIVF paper prints the given name first.
                require(authors[position - 1] in {profile.get("name"), profile.get("nativeName"), "Minh Quan Luong"}, f"{where}: owner name does not match author position")
        require(rec.get("correspondingAuthor") is None or type(rec.get("correspondingAuthor")) is bool, f"{where}: correspondingAuthor must be boolean or null")
        presentation = check_iso(rec.get("presentationDate"), f"{where}.presentationDate")
        published = check_iso(rec.get("publicationDate"), f"{where}.publicationDate")
        verified = check_iso(rec.get("lastVerifiedDate"), f"{where}.lastVerifiedDate")
        if rec.get("presentationStatus") == "presented" and presentation:
            require(presentation <= as_of, f"{where}: a future scheduled presentation cannot be completed")
        if published:
            require(published <= as_of, f"{where}: future publication date cannot be completed")
            require(rec.get("publicationStatus") == "published", f"{where}: publication date conflicts with status")
        if verified:
            require(verified <= as_of, f"{where}: verification date is in the future")
        if rec.get("publicationStatus") == "published":
            require(rec.get("proceedingsStatus") not in {None, "unknown"}, f"{where}: publication requires proceedings evidence")
        if rec.get("citationVerified"):
            require(isinstance(authors, list) and bool(authors) and verified is not None, f"{where}: verified citation needs authors and verification date")
        doi = rec.get("doi")
        require(doi is None or (isinstance(doi, str) and bool(re.fullmatch(r"10\.\d{4,9}/\S+", doi))), f"{where}: invalid DOI")
        for field in ("paperId", "abstract", "officialUrl", "authorizedPdf", "codeRepository"):
            require(rec.get(field) is None or isinstance(rec.get(field), str), f"{where}.{field}: string or null required")

    accepted = [r for r in data["publications"] if r.get("acceptanceStatus") == "accepted" and r.get("publicVisibility")]
    first = [r for r in accepted if r.get("ownerAuthorPosition") == 1]
    require(len(accepted) == 5, "Approved baseline requires five visible accepted conference records")
    require(len(first) == 3, "Approved baseline requires three first-author accepted conference records")
    require("paper-05" in pubs and pubs["paper-05"].get("venueShort") == "DEFI 2026", "Mandatory fifth DEFI record missing")
    require(pubs.get("paper-05", {}).get("presentationStatus") != "presented" or as_of >= date(2026, 12, 30), "DEFI scheduled presentation cannot be counted completed before its date")

    # IEEE RIVF 2026: verified against the tentative proceedings archive (EDAS, released 2026-12-20).
    # V5.0: 871 and 1084 were proceedings page numbers; the authors' posters carry the paper numbers.
    rivf_expected = {"paper-04": ("103", 1, "First Author"), "paper-02": ("167", 2, "Second Author")}
    for pid, (paper_id, position, role) in rivf_expected.items():
        rec = pubs.get(pid, {})
        where = f"publication {pid}"
        require(rec.get("venueShort") == "RIVF 2026", f"{where}: expected RIVF 2026 record")
        require(rec.get("paperId") == paper_id, f"{where}: RIVF paper ID must match the proceedings")
        require(rec.get("ownerAuthorPosition") == position and rec.get("contributionRole") == role, f"{where}: RIVF author position changed")
        require(rec.get("acceptanceStatus") == "accepted" and rec.get("presentationStatus") == "presented", f"{where}: RIVF must be accepted and presented")
        require(rec.get("proceedingsStatus") == "tentative" and rec.get("proceedingsReleaseDate") == "2026-12-20", f"{where}: tentative proceedings metadata required")
        require(rec.get("publicationStatus") != "published" and rec.get("doi") is None and rec.get("publicationDate") is None, f"{where}: no final publication or DOI is verified")
    for rec in data["publications"]:
        if rec.get("proceedingsStatus") == "tentative":
            require(rec.get("publicationStatus") != "published", f"publication {rec.get('id')}: tentative proceedings do not establish publication")
            check_iso(rec.get("proceedingsReleaseDate"), f"publication {rec.get('id')}.proceedingsReleaseDate")

    slug_seen: set[str] = set()
    for rec in data["projects"]:
        where = f"project {rec.get('id')}"
        text_fields(rec, ("slug", "title", "category", "status", "summary", "problem", "motivation", "question", "reproducibility", "availability"), where)
        list_fields(rec, ("scope", "architecture", "methodology", "evaluation", "findings", "limitations", "pillars", "tracks", "relatedPublications"), where)
        require(type(rec.get("publicVisibility")) is bool, f"{where}: publicVisibility must be boolean")
        slug = rec.get("slug")
        require(isinstance(slug, str) and bool(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug)), f"{where}: invalid route slug")
        if isinstance(slug, str):
            require(slug not in slug_seen, f"{where}: duplicate route slug")
            slug_seen.add(slug)
    require({"asean-data-audit", "vn30-benchmark", "pit-benchmark", "event-registry"} <= set(projects), "Required existing research project missing")
    require({r.get("id") for r in data["research_agenda"]} == {"N01", "N02", "N03", "D01", "I13", "PIT", "I01", "I10"}, "Approved research agenda records must be preserved")
    for rec in data["research_agenda"]:
        text_fields(rec, ("title", "status", "maturity", "description"), f"agenda {rec.get('id')}")
        require(rec.get("maturity") != "published", "Research candidates cannot be published contributions")

    for group in ("publications", "projects", "research_agenda"):
        for rec in data[group]:
            for field, targets in (("pillars", pillars), ("tracks", tracks), ("relatedProjects", projects), ("relatedPublications", pubs)):
                if field in rec and isinstance(rec[field], list):
                    for ref in rec[field]:
                        require(isinstance(ref, str) and ref in targets, f"{group} {rec.get('id')}: unknown {field} reference")
    for rec in data["research_pillars"]:
        for field, targets in (("relatedProjects", projects), ("relatedPublications", pubs)):
            for ref in rec.get(field, []):
                require(isinstance(ref, str) and ref in targets, f"pillar {rec.get('id')}: unknown {field} reference")

    def walk(value: object, path: str = "data") -> None:
        if isinstance(value, dict):
            for key, item in value.items():
                if key.lower() in {"phone", "telephone", "mobile", "password", "accesstoken", "apikey", "privatekey"}:
                    require(item in (None, ""), f"{path}: private field is not allowed")
                if key.lower() in {"url", "officialurl", "coderepository", "authorizedpdf"} and item is not None:
                    parsed = urlparse(item) if isinstance(item, str) else None
                    valid = parsed is not None and ((parsed.scheme == "https" and bool(parsed.netloc) and not parsed.username and not parsed.password) or (parsed.scheme == "mailto" and bool(parsed.path)))
                    require(valid, f"{path}.{key}: valid public HTTPS/mailto URL required")
                walk(item, f"{path}.{key}")
        elif isinstance(value, list):
            for i, item in enumerate(value):
                walk(item, f"{path}[{i}]")
        elif isinstance(value, str):
            require(not SENSITIVE.search(value), f"{path}: potential secret detected (value withheld)")
            require(not PHONE.search(value), f"{path}: potential private phone detected (value withheld)")
            require(not re.search(r"(?i)\b[A-Z]:[\\/]", value), f"{path}: local filesystem path is not public content")

    # Reader-facing fields of public records must not contain process/verification commentary.
    def check_public_copy() -> None:
        for collection in ("publications", "projects", "experience", "affiliations", "certifications", "education"):
            for rec in data[collection]:
                if rec.get("publicVisibility") is False or (rec.get("publicVisibility") is None and collection in ("projects",)):
                    continue
                for key, value in rec.items():
                    if key in {"source", "verificationNote", "verificationState"}:
                        continue  # provenance fields, not rendered
                    values = value if isinstance(value, list) else [value]
                    for item in values:
                        if isinstance(item, str) and PROCESS_LEAK.search(item):
                            errors.append(f"{collection} {rec.get('id', rec.get('slug'))}.{key}: implementation commentary leaked into public copy")
    check_public_copy()
    walk(data)
    from validate_engineering import validate_engineering
    errors.extend(validate_engineering(data_dir.parent, data))
    return errors, {"data_files": len(data), "accepted_records": len(accepted), "first_author_records": len(first), "public_projects": sum(r.get("publicVisibility") is True for r in data["projects"]), "pillars": len(pillars), "tracks": len(tracks)}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=ROOT / "data")
    parser.add_argument("--as-of", type=date.fromisoformat, default=date.today())
    args = parser.parse_args()
    try:
        errors, counts = validate(args.data_dir, args.as_of)
    except (TypeError, KeyError, AttributeError) as exc:
        print(f"FAIL: malformed content schema ({type(exc).__name__})", file=sys.stderr)
        return 1
    if errors:
        print("CONTENT VALIDATION FAILED", file=sys.stderr)
        for message in errors:
            print(f"- {message}", file=sys.stderr)
        return 1
    print("CONTENT VALIDATION PASS " + json.dumps(counts, sort_keys=True))
    print("Counts describe CV/owner-reported records; primary academic verification remains pending.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
