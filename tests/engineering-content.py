"""Exercise release-blocking content invariants with isolated mutations."""
from pathlib import Path
import copy
import json
import sys
import tempfile
import shutil

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from validate_engineering import validate_engineering

data={name:json.loads((ROOT/'data'/f'{name}.json').read_text(encoding='utf-8')) for name in ['projects','publications']}
assert not validate_engineering(ROOT,data)
mutations=[('eligibleSecurities',30),('selectedRecords',1792),('algorithms',16),('acquiredDaily',48644)]
cache = ROOT / '.cache'
cache.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory(prefix='engineering-',dir=cache) as tmp:
    root=Path(tmp);shutil.copytree(ROOT/'data',root/'data');shutil.copytree(ROOT/'public',root/'public')
    path=root/'data/projects/vnfinlake.json';original=path.read_bytes()
    for key,value in mutations:
        obj=json.loads(original);obj['secondaryMetrics'][key]=value;path.write_text(json.dumps(obj),encoding='utf-8')
        assert validate_engineering(root,data),f'Must reject conflated {key}'
    path.write_bytes(original)
    for change in ['duplicate','proposal','publication','baseline','alignment']:
        mutated=copy.deepcopy(data)
        if change=='duplicate':mutated['projects'].append(copy.deepcopy(next(p for p in mutated['projects'] if p['id']=='vnfinlake')))
        if change=='proposal':next(p for p in mutated['projects'] if p['id']=='radarbase-kubernetes')['status']='Completed research paper'
        if change=='publication':mutated['publications'].pop()
        if change=='baseline':mutated['projects'][0]['scope'].append('Unrelated benchmark statistic')
        if change=='alignment':next(p for p in mutated['projects'] if p['id']=='vnfinlake')['pillars'].append('P3')
        assert validate_engineering(root,mutated),f'Must reject {change}'
print('PASS: baseline content plus 9 independent scope, preservation, attribution and status mutation checks')
