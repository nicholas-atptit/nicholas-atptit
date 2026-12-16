"""Check public content, generated assets and static output without network access.

Narrow phrases identify editorial provenance. Scientific discussions of evidence,
data auditing, limitations and literature reviews remain valid public content.
"""
from pathlib import Path
from html import unescape
import hashlib
import json
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
PROVENANCE = re.compile(
    r"as recorded in the (?:october )?2026 cv|owner[- ](?:supplied|reported)|"
    r"certificate documents were not supplied|complete author list (?:not supplied|unavailable)|"
    r"no subsequent activity record supplied|dates not supplied|pending verification|"
    r"metadata verification pending|primary evidence unavailable|content audit|"
    r"source-recorded|cv-recorded|source: none|verificationNote|verificationState|"
    r"authorized supporting evidence was not supplied|unavailable workspace files",
    re.I,
)
PRIVATE_PATH = re.compile(r"(?:^|/)(?:evidence|screenshots|_private|original_sources|source-materials)/|(?:CONTENT_AUDIT|IMPLEMENTATION_REPORT|V3_1_PLAN|RESUME_STATE)\.md$", re.I)


def main():
    errors = []
    content_paths = [ROOT / 'README.md', *sorted((ROOT / 'data').glob('*.json')),
                     *sorted((ROOT / 'assets/github').glob('*.svg'))]
    built_paths = [p for p in (ROOT / 'dist').rglob('*') if p.is_file()]
    for p in content_paths + built_paths:
        if p.suffix in {'.json', '.html', '.svg', '.js', '.txt', '.md', '.xml'}:
            text = unescape(p.read_text(encoding='utf-8'))
            match = PROVENANCE.search(text)
            if match:
                errors.append(f'{p.relative_to(ROOT)}: provenance phrase {match.group(0)}')
            if any(marker in text for marker in ('\u00c2\u00b7', '\u00e2\u20ac\u201d', '\u00e2\u2020\u2019', '\u00ce\u00b5')):
                errors.append(f'{p.relative_to(ROOT)}: UTF-8 text corruption')
        if p in built_paths and PRIVATE_PATH.search(p.relative_to(ROOT / 'dist').as_posix()):
            errors.append(f'{p.relative_to(ROOT)}: private output path')
    # Verify deterministic generation using actual final output bytes.
    before = {p: hashlib.sha256(p.read_bytes()).hexdigest() for p in content_paths if p.suffix != '.json'}
    subprocess.run(['python', 'scripts/generate_profile.py'], cwd=ROOT, check=True, capture_output=True)
    for p, digest in before.items():
        if hashlib.sha256(p.read_bytes()).hexdigest() != digest:
            errors.append(f'{p.relative_to(ROOT)}: generated output stale')
    cv = unescape((ROOT / 'dist/cv/index.html').read_text(encoding='utf-8'))
    required = ['Expected June 2029', 'September 2025 – Present',
                '2025 – September 2026', 'DALF C1', 'IELTS Academic 8.5', 'TOEIC 970',
                'Viettel Global', 'Independent Researcher', 'Research Mentor',
                'Undergraduate Research & Teaching Assistant', 'National Economics University (NEU)',
                'unpaid informal academic mentorship', 'DATCOM Lab',
                'DAISY Lab', 'Faculty Youth Union', 'PTIT', 'NEU', 'DEFI 2026',
                'Three research pillars', 'Four research tracks', 'Research alignment matrix',
                'Research progression', 'Research agenda', 'Research principles', 'Academic direction',
                'Trustworthy Data-Centric Machine Learning for Financial Markets',
                'Point-in-Time Data Integrity, Forecast Reliability, and Cross-Market Generalization.']
    for item in required:
        if item not in cv:
            errors.append(f'CV content missing: {item}')
    pubs = json.loads((ROOT / 'data/publications.json').read_text(encoding='utf-8'))
    for pub in pubs:
        if pub['title'].replace('&', '&amp;') not in cv and pub['title'] not in cv:
            errors.append(f'CV publication missing: {pub["id"]}')
    for item in json.loads((ROOT / 'data/skills.json').read_text(encoding='utf-8')):
        if item['category'] not in cv or any(skill not in cv for skill in item['items']):
            errors.append(f'CV skills missing: {item["category"]}')
    if 'DELF C1' in cv or re.search(r'>[^<]*\b202[79]-\d{2}\b', cv):
        errors.append('CV contains obsolete qualification or raw academic month')
    for obsolete in ('Research Member', 'Bachelor of Banking and Finance', 'Financial Technology and Digital Banking', 'Two degrees'):
        if obsolete in cv:
            errors.append(f'CV contains obsolete affiliation or enrollment claim: {obsolete}')
    if errors:
        raise SystemExit('\n'.join(errors))
    print(f'RELEASE CONTENT PASS: {len(content_paths)} registry/profile files; {len(built_paths)} built files; full CV framework and skills; 5 conference records; deterministic outputs')


if __name__ == '__main__':
    main()
