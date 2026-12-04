"""Scan intended public files, static output and all reachable Git blobs.

No matched secret values are printed. This complements explicit image review
and independently rendered CV inspection; it is not a rights certification.
"""
from pathlib import Path
import json
import re
import subprocess

ROOT=Path(__file__).resolve().parents[1]
PRIVATE=re.compile(r'(?:^|/)(?:_private|private|evidence|screenshots|original_sources|source-materials)(?:/|$)|RESUME_STATE|CONTENT_AUDIT',re.I)
SENSITIVE=re.compile(r'AKIA[A-Z0-9]{16}|github_pat_[A-Za-z0-9_]{15,}|gh[pousr]_[A-Za-z0-9]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|arn:aws:[^\s"<>]*:\d{12}:|\b(?:B\d{2}DC[A-Z]+\d{3}|D\d{2}CQ[A-Z]+\d{3})\b|\b(?:10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)\b|\b[A-Z]:\\(?:Users|github|VSEF)',re.I)
TEXT={'.json','.html','.svg','.js','.ts','.astro','.css','.txt','.md','.xml','.yaml','.yml','.py','.mjs'}


def git(*args):return subprocess.check_output(['git',*args],cwd=ROOT)


def main():
    errors=[]
    paths=git('ls-files','--cached','--others','--exclude-standard','-z').decode('utf-8').split('\0')
    scanned=0
    for name in [n for n in paths if n]:
        p=ROOT/name
        if PRIVATE.search(name):errors.append('Private intended public path: '+name)
        if p.suffix in {'.docx','.pptx','.csv','.parquet','.pem','.key'}:errors.append('Restricted artifact extension: '+name)
        if p.is_file() and p.suffix in TEXT:
            scanned+=1
            if SENSITIVE.search(p.read_text(encoding='utf-8')):errors.append('Sensitive pattern in public source: '+name)
    for p in (ROOT/'dist').rglob('*'):
        if not p.is_file():continue
        name=p.relative_to(ROOT/'dist').as_posix()
        if PRIVATE.search(name):errors.append('Private static output path: '+name)
        if p.suffix in TEXT:
            scanned+=1
            if SENSITIVE.search(p.read_text(encoding='utf-8')):errors.append('Sensitive pattern in static output: '+name)
    objects=git('rev-list','--objects','--all').decode('utf-8').splitlines()
    blobs=0
    for entry in objects:
        parts=entry.split(' ',1)
        if len(parts)<2:continue
        sha,name=parts
        if PRIVATE.search(name):errors.append('Private path in reachable history: '+name)
        if git('cat-file','-t',sha).strip()!=b'blob':continue
        blobs+=1
        if Path(name).suffix in TEXT:
            if SENSITIVE.search(git('cat-file','blob',sha).decode('utf-8',errors='replace')):errors.append('Sensitive pattern in reachable blob: '+sha)
    report={'passed':not errors,'publicTextFilesScanned':scanned,'reachableCommits':int(git('rev-list','--all','--count')),'reachableBlobs':blobs,'findings':errors}
    print(json.dumps(report,indent=2))
    if errors:raise SystemExit(1)


if __name__=='__main__':main()
