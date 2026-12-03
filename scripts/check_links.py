"""Check every built HTML link/anchor and local asset at the Pages project base.

Checks only static output bytes; external URLs are counted, not requested or
claimed live. Run after generating the public CV PDF. No network is required.
"""
from __future__ import annotations

import argparse
from html.parser import HTMLParser
import json
from pathlib import Path
import posixpath
import re
import sys
from urllib.parse import unquote, urljoin, urlparse

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://nicholas-atptit.github.io"
DEFAULT_BASE = "/nicholas-atptit/"
PRIVATE_SUFFIXES = {".parquet", ".feather", ".arrow", ".zip", ".tex", ".docx", ".pem", ".key", ".ipynb"}
PRIVATE_NAMES = re.compile(r"(?i)(?:Luong_Minh_Quan_CV_updated|nicholas-academic-portfolio\.zip|Pasted text\(|\.env(?:\.|$)|credentials|manuscript|acceptance[_ -]?letter)")
WINDOWS_PATH = re.compile(r"(?i)(?:\b[A-Z]:[\\/]|file://)")


class Document(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.ids: set[str] = set()
        self.duplicates: set[str] = set()
        self.urls: list[str] = []
        self.canonical: str | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        identifier = values.get("id")
        if identifier:
            if identifier in self.ids:
                self.duplicates.add(identifier)
            self.ids.add(identifier)
        if tag == "a" and values.get("name"):
            self.ids.add(str(values["name"]))
        for attr in ("href", "src", "poster", "action"):
            if values.get(attr):
                self.urls.append(str(values[attr]))
        srcset = values.get("srcset")
        if srcset and not srcset.strip().startswith("data:"):
            self.urls.extend(part.strip().split()[0] for part in srcset.split(",") if part.strip())
        if values.get("style"):
            self.urls.extend(css_urls(str(values["style"])))
        if tag == "link" and values.get("rel") == "canonical":
            self.canonical = values.get("href")
        if tag == "meta" and values.get("property") in {"og:image", "og:url"} and values.get("content"):
            self.urls.append(str(values["content"]))


def css_urls(source: str) -> list[str]:
    return [m.strip(" \t\r\n\"'") for m in re.findall(r"url\(\s*([^)]*)\)", source)]


def check(dist: Path, base: str) -> tuple[list[str], dict[str, int]]:
    errors: list[str] = []
    documents: dict[Path, Document] = {}
    raw_texts: dict[Path, str] = {}
    external: set[str] = set()
    checked = 0
    dist = dist.resolve()
    if not dist.is_dir():
        return ["Production output directory is missing; run the build first."], {}
    html_files = sorted(dist.rglob("*.html"))
    if not html_files:
        return ["Production output contains no HTML pages."], {}

    for path in dist.rglob("*"):
        if not path.is_file():
            continue
        relative = path.relative_to(dist).as_posix()
        if path.suffix.lower() in PRIVATE_SUFFIXES or PRIVATE_NAMES.search(relative):
            errors.append(f"Private/source artifact must not be deployed: {relative}")
        if path.suffix.lower() in {".html", ".css", ".js", ".mjs", ".json", ".svg", ".txt", ".xml"}:
            source = path.read_text(encoding="utf-8")
            raw_texts[path] = source
            if WINDOWS_PATH.search(source):
                errors.append(f"Local filesystem path found in production output: {relative}")

    for path in html_files:
        doc = Document()
        doc.feed(raw_texts[path])
        documents[path] = doc
        if doc.duplicates:
            errors.append(f"{path.relative_to(dist)}: duplicate HTML IDs: {', '.join(sorted(doc.duplicates))}")

    def route_url(path: Path) -> str:
        relative = path.relative_to(dist).as_posix()
        route = relative[:-10] if relative.endswith("index.html") else relative
        return SITE + base + route

    def inspect(raw: str, source_path: Path) -> None:
        nonlocal checked
        raw = raw.strip()
        if not raw:
            return
        parsed_raw = urlparse(raw)
        if parsed_raw.scheme in {"mailto", "data", "blob"}:
            return
        if parsed_raw.scheme and parsed_raw.scheme not in {"http", "https"}:
            errors.append(f"{source_path.relative_to(dist)}: unsupported URL scheme")
            return
        absolute = urlparse(urljoin(route_url(source_path), raw))
        if absolute.netloc != urlparse(SITE).netloc:
            external.add(raw)
            return
        if not absolute.path.startswith(base):
            errors.append(f"{source_path.relative_to(dist)}: internal URL escapes Pages base: {raw}")
            return
        local = unquote(absolute.path[len(base):])
        # Decode before normalizing so encoded traversal cannot evade confinement.
        normalized = posixpath.normpath(local)
        if normalized == ".." or normalized.startswith("../") or normalized.startswith("/"):
            errors.append(f"{source_path.relative_to(dist)}: URL traversal outside output: {raw}")
            return
        target = (dist / normalized).resolve()
        if not target.is_relative_to(dist):
            errors.append(f"{source_path.relative_to(dist)}: asset resolves outside output")
            return
        if target.is_dir():
            target = target / "index.html"
        checked += 1
        if not target.is_file():
            errors.append(f"{source_path.relative_to(dist)}: missing local target: {raw}")
            return
        fragment = unquote(absolute.fragment)
        if fragment and target in documents and fragment not in documents[target].ids:
            errors.append(f"{source_path.relative_to(dist)}: missing fragment #{fragment} in {target.relative_to(dist)}")

    for path, doc in documents.items():
        for value in doc.urls:
            inspect(value, path)
        if not doc.canonical:
            errors.append(f"{path.relative_to(dist)}: canonical URL missing")
        elif not doc.canonical.startswith(SITE + base):
            errors.append(f"{path.relative_to(dist)}: canonical URL has incorrect Pages base")
    for path, source in raw_texts.items():
        if path.suffix == ".css":
            for value in css_urls(source):
                # CSS relative references resolve against the CSS file, not a page.
                inspect(value, path)

    # Nonpublic project descriptions must not leak through a bundled JSON/module.
    registry_path = ROOT / "data" / "projects.json"
    if registry_path.is_file():
        projects = json.loads(registry_path.read_text(encoding="utf-8"))
        for project in projects:
            if project.get("publicVisibility") is False:
                title = project.get("title", "")
                if title and any(title in source for source in raw_texts.values()):
                    errors.append(f"Nonpublic project title leaked into static output: {project.get('id')}")
    if not (dist / "sitemap.xml").is_file() and not (dist / "sitemap-index.xml").is_file():
        errors.append("Sitemap missing from production output")
    if not (dist / "robots.txt").is_file():
        errors.append("robots.txt missing from production output")
    return list(dict.fromkeys(errors)), {"html_pages": len(documents), "local_references_checked": checked, "external_urls_not_live_checked": len(external)}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dist", type=Path, default=ROOT / "dist")
    parser.add_argument("--base", default=DEFAULT_BASE)
    args = parser.parse_args()
    if not args.base.startswith("/") or not args.base.endswith("/"):
        parser.error("--base must start and end with /")
    errors, counts = check(args.dist, args.base)
    if errors:
        print("STATIC LINK VALIDATION FAILED", file=sys.stderr)
        for message in errors:
            print(f"- {message}", file=sys.stderr)
        return 1
    print("STATIC LINK VALIDATION PASS " + json.dumps(counts, sort_keys=True))
    print("External URL reachability was not tested by this script.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
