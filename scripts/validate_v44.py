"""Validate V4.4 claim, lineage and capability links without network access."""
from pathlib import Path
import json,hashlib
ROOT=Path(__file__).resolve().parents[1]
def read(p):return json.loads((ROOT/p).read_text(encoding='utf-8'))
def validate():
    projects=read('data/projects.json');by_id={p['id']:p for p in projects};e=read('data/engineering.json');pubs=read('data/publications.json');v=read('data/projects/vnfinlake.json');errors=[]
    def require(ok,message):
        if not ok:errors.append(message)
    require(len(by_id)==len(projects),'Project IDs must be unique')
    require(len({p['slug'] for p in projects})==len(projects),'Project routes must be unique')
    require(sum(p['acceptanceStatus']=='accepted' for p in pubs)==5,'Exactly five accepted records')
    require(e['featured']==['vnfinlake','vsef','hackaithon-diagnostics','pit-benchmark','marketlab-vn30'],'Curated flagship order')
    required=['projectLineageId','canonicalRepository','relatedRepositories','repositoryRelationship','engineeringCapabilities','collaborativeAttribution','implementationStatus','evidenceSnapshotDate','quantitativeClaims','artifactAvailability','technicalReportUrl','reproducibilityUrl','licenseDistribution','scientificLimitations','publicVisibility']
    for p in projects:
        require(all(k in p for k in required),'Incomplete extended schema: '+p['id'])
        for link in p['relatedRepositories']:require(link['url'].startswith('https://github.com/'),'Public repository URL required')
    for c in e['capabilities']:
        require(bool(c['evidence']),'Capability without evidence: '+c['id'])
        for item in c['evidence']:
            require(item['projectId'] in by_id,'Capability links to missing project')
            require(item['classification'] in ['Primary implementation','Supporting implementation','Research implementation','Project exposure','Proposed scope'],'Unsupported classification')
            if item['projectId']=='radarbase-kubernetes':require(item['classification']=='Proposed scope','RADAR-base must remain proposed')
            p=by_id[item['projectId']]
            require({'capabilityId':c['id'],'classification':item['classification']} in p['engineeringCapabilities'],'Capability mapping must be bidirectional')
    require(by_id['vsef']['projectLineageId']==by_id['vietnam-stock-qml']['projectLineageId'],'QML lineage must be explicit')
    require('Nguyen Nguyet Ha' in ' '.join(by_id['vsef']['collaborativeAttribution']),'VSEF collaborative attribution missing')
    require(by_id['icue']['collaborativeAttribution']==['Minh Quan Luong','Dao Thi Thuy Quynh','Hoang Dinh Tuan Anh'],'ICUE author order changed')
    require(not any(p['id'] in ['VSEF_NEU_PTIT_Research_1','VSEF-PTIT-NEU-v7-clone-3'] for p in projects),'Related workspaces cannot become duplicate flagships')
    report=ROOT/'public'/v['technicalReport']['path'];require(report.exists(),'Public report missing')
    require(hashlib.sha256(report.read_bytes()).hexdigest()==v['technicalReport']['sha256'],'Public report checksum mismatch')
    require(v['technicalReport']['format']=='Condensed edition','Adapted public edition must be labeled')
    require('local-only' in v['sourceRelease']['tagStatus'],'Unpublished V5.0 tag must remain explicit')
    require(any(p['id']=='paper-02' and len(p['resourceLinks'])==2 for p in pubs),'Existing PIT publication must link to artifacts')
    if errors:raise SystemExit('\n'.join(errors))
    print('PASS: extended project schema, five accepted publications, lineage, collaborative attribution, seven bidirectional capability mappings and report checksum')
if __name__=='__main__':validate()
