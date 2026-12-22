"""Validate scoped engineering claims and preservation of approved research."""
import hashlib
import json
from pathlib import Path


def digest(value):
    return hashlib.sha256(json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode('utf-8')).hexdigest()


# Acceptance, authorship and bibliographic fields stay locked; conference lifecycle fields may advance with evidence.
LIFECYCLE_FIELDS={'resourceLinks','presentationStatus','presentationSchedule','presentationLocation','proceedingsStatus','proceedingsReleaseDate','paperId','lastVerifiedDate'}

def validate_engineering(root:Path, data:dict):
    errors=[]
    def require(condition,message):
        if not condition:errors.append('Engineering: '+message)
    records=data['projects']; projects={p['id']:p for p in records}
    v=json.loads((root/'data/projects/vnfinlake.json').read_text(encoding='utf-8'))
    m=json.loads((root/'data/projects/marketlab-vn30.json').read_text(encoding='utf-8'))
    baseline=json.loads((root/'data/project_preservation.json').read_text(encoding='utf-8'))
    for id,entry in baseline['projects'].items():
        require(id in projects,'previous project missing: '+id)
        require(digest({k:projects.get(id,{}).get(k) for k in entry['keys']})==entry['sha256'],'previous project changed: '+id)
    # V4.4 adds resource links only; bibliographic, author and acceptance records stay locked.
    require(digest([{k:v for k,v in p.items() if k not in LIFECYCLE_FIELDS} for p in data['publications']])==baseline['publicationsSha256'],'five original conference records must remain unchanged')
    ids={'vnfinlake','marketlab-vn30','radarbase-kubernetes','ris-6g'}
    require(ids<=projects.keys(),'all four additions are required')
    require(sum(p.get('flagship') is True for p in records)==1 and projects['vnfinlake'].get('flagship') is True,'exactly one VNFinLake flagship record required')
    require(sum(p['slug']=='vnfinlake' for p in records)==1,'duplicate VNFinLake route')
    require({'Flagship Engineering','Coursework','Cloud Computing'}<=set(projects['vnfinlake']['classifications']),'coursework and flagship classification must coexist')
    require(projects['vnfinlake']['role']=='End-to-End System Architect & Developer','owner role changed')
    require('Proposal' in projects['radarbase-kubernetes']['status'],'RADAR-base proposal cannot become completed research')
    require(projects['radarbase-kubernetes']['role']=='Student Research Project Lead','research leadership role')
    require(projects['ris-6g']['status']=='Research Report — 2025','RIS report status')
    require(projects['ris-6g']['reportDate']=='November 2025','RIS report date')
    require(v['projectId']=='vnfinlake' and v['version']=='V5.0' and v['sourceTag']=='v5.0.0' and v['snapshotDate']=='2026-12-03','version and measurement date required')
    expected={'securities':30,'intradayCandles':703868,'releaseDatasetRows':48644,'streams':183,'registryEntries':16,'forecastRecords':1792}
    require({x['id']:x['value'] for x in v['metrics']}==expected,'six flagship metrics changed or conflated')
    n=v['secondaryMetrics']
    for key,value in dict(acquiredDaily=48620,initialValidated=48614,invalidBars=6,intradaySessions=64,partitions=720,algorithms=11,baselines=5,horizons=4,eligibleSecurities=28,selectedRecords=112,timeframes=8,modules=8,schedules=4,expansionRestRequests=690).items():
        require(n.get(key)==value,'measurement scope changed: '+key)
    require(n['initialValidated']==n['acquiredDaily']-n['invalidBars'],'invalid bars must be excluded, not repaired')
    require(n['eligibleSecurities']*n['horizons']*expected['registryEntries']==expected['forecastRecords'],'actual forecast coverage')
    require(n['eligibleSecurities']*n['horizons']==n['selectedRecords'],'selected-model forecast coverage')
    require(len(v['models'])==16 and len({x['id'] for x in v['models']})==16,'unique model and baseline identifiers')
    require(sum(x['kind']=='Baseline' for x in v['models'])==5,'statistical baselines must remain distinct')
    require(sum(x['kind']!='Baseline' for x in v['models'])==11,'eleven ML algorithms')
    require('P3' not in projects['vnfinlake']['pillars'] and projects['vnfinlake']['pillars']==['P1','P2'],'VN30 implementation is not cross-market evidence')
    require(projects['marketlab-vn30']['pillars']==['P1','P2'] and projects['marketlab-vn30']['tracks']==['D'],'MarketLab alignment')
    require(len(m['relationships'])==16,'sixteen foreign-key relationships')
    require(len(m['tables'])==13 and len({x['name'] for x in m['tables']})==13,'13 distinct relational tables')
    require(m['historicalExecutions']==m['uniqueValidationCases']*m['historicalDatabases']==176,'44 cases repeated in four databases')
    require([x['mae'] for x in v['benchmark']['rows']]==[.01530,.03545,.05017,.07194],'negative benchmark finding values')
    require('Random Walk' in v['benchmark']['finding'] and 'negative' in v['benchmark']['finding'],'negative findings must be preserved')
    require([x['seconds'] for x in v['collectorRecovery']]==[19.7,117,65,29],'startup and total interruption must remain separate')
    require([x['seconds'] for x in v['objectRecovery']]==[.15,1.16,5.36],'object recovery measurements')
    require(v['cost']['base']==16.89>v['cost']['budget']==15 and v['cost']['afterAllowances']==11.69,'cost model and target outcome')
    for s in v['screenshots']:
        require(s['src'].startswith('projects/vnfinlake/') and '..' not in s['src'],'safe screenshot path')
        require((root/'public'/s['src']).is_file(),'screenshot missing')
    require(len(projects['vnfinlake']['limitations'])>=7,'substantive limitations must remain visible')
    # Nested data is public too. Account numbers, ARNs, internal IPs and paths
    # must never be introduced through project-specific files.
    import re
    content=json.dumps([v,m],ensure_ascii=False)
    require(not re.search(r'arn:aws:|\b\d{12}\b|(?:\b10\.|\b172\.(?:1[6-9]|2\d|3[01])\.|\b192\.168\.)\d+\.\d+|[A-Z]:\\',content),'private infrastructure detail in nested public data')
    return errors
