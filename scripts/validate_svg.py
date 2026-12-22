"""Validate generated SVG accessibility, dimensions and script-free embedding."""
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
NS = "{http://www.w3.org/2000/svg}"


def validate(root=ROOT):
    paths = sorted((root / "assets" / "github").glob("*.svg")) + sorted((root / "public" / "projects").rglob("*.svg"))
    errors = []
    required = {"hero-light.svg", "hero-dark.svg", "research-identity.svg", "research-pillars.svg", "research-tracks.svg", "research-alignment.svg", "research-progression.svg", "publications-header.svg", "tech-stack.svg", "research-infrastructure.svg", "academic-background.svg", "footer.svg"} | {f"publication-{i:02}.svg" for i in range(1, 6)}
    missing = required - {p.name for p in paths}
    if missing:
        errors.append("Missing required assets: " + ", ".join(sorted(missing)))
    for p in paths:
        try:
            data = p.read_bytes()
            assert not data.startswith(b"\xef\xbb\xbf"), "UTF-8 BOM is forbidden"
            assert b"\r" not in data, "LF line endings are required (found CR)"
            raw = data.decode("utf-8")
            tree = ET.fromstring(raw)
            assert tree.tag == NS + "svg", "SVG root namespace is required"
            assert tree.get("viewBox"), "viewBox is required"
            assert tree.get("width") and tree.get("height"), "Explicit dimensions are required"
            assert tree.get("role") == "img", "Accessible image role is required"
            for name in ("title", "desc"):
                child = tree.find(NS + name)
                assert child is not None and child.text, f"Accessible {name} is required"
            ids = [el.get("id") for el in tree.iter() if el.get("id")]
            assert len(ids) == len(set(ids)), "Duplicate element IDs"
            for el in tree.iter():
                assert el.tag not in {NS + "script", NS + "foreignObject", NS + "image"}, "Executable or external-image content is forbidden"
                for k, v in el.attrib.items():
                    assert not k.lower().startswith("on"), "Event handlers are forbidden"
                    if k.lower().endswith("href"):
                        assert v.startswith("#"), "External references are forbidden"
                    assert "javascript:" not in v.lower(), "Executable URL forbidden"
            assert "prefers-reduced-motion" in raw, "Motion preference fallback is required"
            assert len(raw.encode("utf-8")) < 150_000, "Asset exceeds 150 KB budget"
        except (ET.ParseError, AssertionError, UnicodeDecodeError) as exc:
            errors.append(f"{p.name}: {exc}")
    if errors:
        print("\n".join(errors))
        return False
    print(f"PASS: {len(paths)} SVG assets parse; dimensions, accessibility, reduced motion and embedding safety verified")
    return True


if __name__ == "__main__":
    sys.exit(0 if validate() else 1)
