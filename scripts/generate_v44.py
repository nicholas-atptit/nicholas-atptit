"""Original explanatory SVGs and concise source-driven profile hierarchy."""
import json,textwrap
from html import escape
from generate_profile import canvas,text,label,PALETTE

def node_box(x,y,width,title,kind='teal'):
    content=f'<rect x="{x}" y="{y}" width="{width}" height="90" rx="3" fill="{PALETTE["surface"]}" stroke="{PALETTE[kind]}"/>'
    for i,line in enumerate(textwrap.wrap(title,max(18,int(width/15)))):
        content+=text(x+18,y+37+i*26,line,23,'ink')
    return content

def edge(path):
    return f'<path d="{path}" stroke="{PALETTE["teal"]}" stroke-width="2" fill="none"/>'

def special_layout(diagram,body):
    layout=diagram.get('layout');n=diagram['nodes']
    if layout=='qml':
        body+=node_box(40,155,530,n[0])+node_box(630,155,530,n[1])+edge('M570 200h60m-10 -6 10 6 -10 6')
        body+=text(40,290,'THREE PARALLEL MODEL FAMILIES / CPU QUANTUM SIMULATION',15,'teal',400,'mono')
        body+=edge('M895 245v18H200v62M600 263v62M1000 263v62')
        for i,title in enumerate(n[2:5]):body+=node_box(40+i*400,325,320,title)
        body+=edge('M200 415v35H600v55M600 415v90M1000 415v35H600')
        body+=node_box(40,505,530,n[6])+node_box(630,505,530,n[7])
        body+=text(40,645,'HISTORICAL CLASSICAL-READOUT PROXY ≠ NEW REAL QNN',16,'muted',400,'mono')
        return body
    if layout=='pit':
        body+=text(40,165,'FROZEN V8.1.1 / PUBLIC AGGREGATE REPRODUCTION',16,'teal',400,'mono')
        for i,title in enumerate(['Public aggregates','Original renderers','Figures and tables','Integrity checks']):
            x=40+i*290;body+=node_box(x,205,250,title)
            if i<3:body+=edge(f'M{x+250} 250h40m-10 -6 10 6 -10 6')
        body+=f'<path d="M40 365H1160" stroke="{PALETTE["muted"]}" stroke-dasharray="6 6"/>'
        body+=text(40,415,'COMPLETE MODEL EXPERIMENTS / SEPARATE INPUT REQUIREMENT',16,'teal',400,'mono')
        body+=node_box(40,455,530,'Restricted security-level inputs')+node_box(630,455,530,'Full model rerun')+edge('M570 500h60m-10 -6 10 6 -10 6')
        body+=text(40,610,'Aggregate reconstruction does not rerun restricted model experiments.',22,'muted')
        return body
    return None


def presented_parts(pub):
    """Ordered English display parts for a presented record (shared by README generators)."""
    parts = ["Presented"]
    if pub.get("presentationSchedule"):
        parts.append(pub["presentationSchedule"])
    if pub.get("presentationLocation"):
        parts.append(pub["presentationLocation"])
    if pub.get("proceedingsStatus") == "tentative":
        parts.append("Included in Tentative Proceedings")
    return parts

def generate_v44(root,data):
    engineering=json.loads((root/'data/engineering.json').read_text(encoding='utf-8'))
    for p in data['projects']:
        if not p.get('diagram'):continue
        diagram=p['diagram'];nodes=diagram['nodes'];body=label(p['category']+' / '+p['status'])
        body+=text(40,108,p['title'].split(' — ')[0],42,'ink',400,'serif')
        special=special_layout(diagram,body)
        if special:body=special
        for i,node in enumerate([] if special else nodes):
            x=40+(i%2)*590;y=155+(i//2)*120
            body+=f'<rect x="{x}" y="{y}" width="530" height="86" rx="3" fill="{PALETTE["surface"]}" stroke="{PALETTE["teal"]}"/>'
            body+=text(x+18,y+28,f'{i+1:02}',13,'teal',400,'mono')
            for j,line in enumerate(textwrap.wrap(node,32)):body+=text(x+65,y+40+j*24,line,23,'ink')
            if i%2==0 and not (diagram.get('layout')=='nexar' and i==6):body+=f'<path d="M{x+530} {y+43}h55m-9 -5 9 5 -9 5" stroke="{PALETTE["teal"]}" fill="none"/>'
            elif i+1<len(nodes):body+=f'<path d="M{x+265} {y+86}v16H305v18m-5 -9 5 9 5 -9" stroke="{PALETTE["teal"]}" fill="none"/>'
        if diagram.get('layout')=='nexar':body+=text(650,638,'BUILD ARTIFACT / SEPARATE FROM RUNTIME',13,'teal',400,'mono')
        body+=text(40,690,'EXPLANATORY ARCHITECTURE / IMPLEMENTATION SCOPE IN THE CASE STUDY',14,'muted',400,'mono')
        svg=canvas(diagram['title'],'Original explanatory workflow. '+diagram['caption'],body,720)
        (root/f'public/projects/{p["id"]}-workflow.svg').write_text(svg,encoding='utf-8',newline='\n')
        (root/f'assets/github/{p["id"]}-workflow.svg').write_text(svg,encoding='utf-8',newline='\n')
    # A compact coordinated capability asset; interactive matrix lives on the site.
    body=label('Engineering / qualitative capability-to-evidence mapping')
    for i,c in enumerate(engineering['capabilities']):
        y=100+i*75;body+=text(40,y,c['title'],25,'ink',400,'serif')
        names=[next(p for p in data['projects'] if p['id']==e['projectId'])['title'].split(' — ')[0].replace('Evidence-Governed ML Diagnostic Framework','HackAIthon') for e in c['evidence']]
        body+=text(40,y+27,' · '.join(names)[:115],15,'muted')
    body+=text(40,640,'RADAR-BASE: PROPOSED SCOPE / NO NUMERICAL PROFICIENCY SCORES',14,'teal',400,'mono')
    svg=canvas('Engineering capability matrix','Project evidence, including implemented research software and a separately marked RADAR-base proposal.',body,680)
    (root/'assets/github/engineering-capabilities.svg').write_text(svg,encoding='utf-8',newline='\n')
    (root/'public/projects/engineering-capabilities.svg').write_text(svg,encoding='utf-8',newline='\n')
    render_readme(root,data,engineering)

def render_readme(root,data,engineering):
    p=data['profile'];ri=data['research_identity'];site=f'https://{p["username"]}.github.io/{p["username"]}/';projects={p['id']:p for p in data['projects']}
    pubs=[p for p in data['publications'] if p['publicVisibility']]
    accepted=sum(p['acceptanceStatus']=='accepted' for p in pubs);first=sum(p['acceptanceStatus']=='accepted' and p['ownerAuthorPosition']==1 for p in pubs)
    md=['<!-- Generated from data/*.json by scripts/generate_profile.py. -->','', '<picture><source media="(prefers-color-scheme: dark)" srcset="assets/github/hero-dark.svg"><img src="assets/github/hero-light.svg" alt="Luong Minh Quan — Turning data into evidence" width="1200"></picture>','',f'# {p["name"]} — {p["nativeName"]}','',f'**{ri["title"]}**','',ri['subtitle'],'',f'**Engineering:** {engineering["identity"]}','',p['tagline'],'','## About','',p['introduction'],'',p['summary'],'',f'[Website]({site}) · [Academic CV]({site}cv/) · [Research Statement]({site}research/statement/) · [Engineering]({site}engineering/)','', '## Selected flagship engineering','']
    for id in ['vnfinlake','vsef','hackaithon-diagnostics','pit-benchmark','marketlab-vn30']:
        project=projects[id]
        md+=[f'### [{project["title"]}]({site}projects/{project["slug"]}/)','',project['summary'],'',f'**{project["role"]}** · {project["status"]}','']
        if id=='vnfinlake':md+=['[Architecture](assets/github/vnfinlake-architecture.svg) · [Public technical report]('+site+project['technicalReportUrl']+') · [Historical Sydney prototype source]('+project['repositoryUrl']+')','', 'V5.0 Hanoi–Singapore source is a separate local release candidate; it is not yet the public repository release. Random Walk had the lowest regression MAE at all four independent-test horizons.','']
        else:md += [f'[Repository]({project["repositoryUrl"]})','']
        if id=='vsef':md+=['Research attribution: Luong Minh Quan (PTIT) and Nguyen Nguyet Ha (NEU). Proprietary; offline research only.','']
        if id=='hackaithon-diagnostics':md+=['Local functionality, demonstration fixtures, optional experiments and future architecture contracts are distinct. No production trading authority.','']
        if id=='pit-benchmark':md+=['Public aggregate inputs reproduce tables and figures; complete model experiments require restricted inputs.','']
    md+=['## Selected research software','', '| Project | Computational contribution | Status |','|---|---|---|']
    for id in ['icue','vietnam-stock-qml','nexar-auto-pricer']:
        project=projects[id];md+=[f'| [{project["title"]}]({site}projects/{project["slug"]}/) | {project["summary"]} | {project["status"]} |']
    md+=['','ICUE authors, in order: Minh Quan Luong; Dao Thi Thuy Quynh; Hoang Dinh Tuan Anh. Working manuscript, not submitted, not accepted, no journal or DOI. Independent validation and validated statistical inference are not established. QML is CPU simulation without a quantum-advantage claim.','', '## Research identity and pillars','',f'![Research identity](assets/github/research-identity.svg)','',ri['question'],'']
    for pillar in data['research_pillars']:md += [f'**{pillar["id"]} — {pillar["title"]}:** {pillar["question"]}','']
    md += [f'[Scientific tracks and methods]({site}research/tracks/) · [Research agenda]({site}research/agenda/) · [Research statement]({site}research/statement/)','','## Publications','',f'**{accepted} accepted conference research records in 2026; {first} first-author accepted records.**','', 'Acceptance, presentation and proceedings publication are separate milestones.','']
    for pub in pubs:
        md += [f'### [{pub["title"]}]({site}publications/{pub["slug"]}/)','', '; '.join(pub['authors'] or []), '',f'{pub["venue"]} · {pub["year"]} · {pub["contributionRole"]}. '+pub.get('acceptanceDescription','Accepted')+'.','']
        if pub['presentationStatus']=='presented':md+=[' · '.join(presented_parts(pub))+'.','']
        elif pub['presentationStatus']=='scheduled':md+=['Presentation scheduled'+(': '+str(pub.get('presentationDate') or pub.get('presentationSchedule')) if pub.get('presentationDate') or pub.get('presentationSchedule') else '')+'.','']
        for link in pub.get('resourceLinks',[]):md += [f'[{link["label"]}]({link["url"]})','']
    md += ['## Research and engineering catalog','',f'[All project case studies]({site}projects/) · [Project and repository lineage]({site}engineering/lineage/)','']
    for project in data['projects']:
        if project['id'] in engineering['featured']+['icue','vietnam-stock-qml','nexar-auto-pricer']:continue
        md += [f'- [{project["title"]}]({site}projects/{project["slug"]}/) — {project["status"]}.']
    md += ['','## Technical capability matrix','','![Qualitative capability mapping](assets/github/engineering-capabilities.svg)','','| Capability | Project evidence |','|---|---|']
    for c in engineering['capabilities']:
        evidence='; '.join(f'[{projects[e["projectId"]]["title"].split(" — ")[0]}]({site}projects/{projects[e["projectId"]]["slug"]}/) ({e["classification"]})' for e in c['evidence'])
        md += [f'| {c["title"]} | {evidence} |']
    md += ['',f'[Interactive capability matrix]({site}engineering/#capabilities)','','## Academic background','','![PTIT and NEU degrees and relevant coursework](assets/github/academic-background.svg)','']
    from generate_profile import friendly_graduation
    for degree in data['education']:
        md += [f'### {degree["institution"]} ({degree["abbreviation"]})', '', degree['degree'], '']
        for detail in (degree.get('faculty'), degree.get('specialization')):
            if detail:
                md += [detail, '']
        md += [f'Expected graduation in {friendly_graduation(degree["expectedGraduation"])}.', '', '**Relevant Coursework**', '',
               ', '.join(data['coursework'][key] for key in degree['coursework']) + '.', '']
    md += ['## Professional experience, research and leadership','']
    for e in data['experience']:
        md += [f'### {e["title"]}','',e['organization']+' · '+e['period'],'']+['- '+x for x in e['responsibilities']]+['']
        if e.get('statusNote'):md += [e['statusNote'],'']
    md += ['## Affiliations and qualifications','']
    for a in data['affiliations']:md += [f'**{a["title"]} — {a["organization"]}** · {a["period"]}. {a["description"]}','']
    for c in data['certifications']:md += ['- '+c['qualification']+(f' ({c["year"]})' if c.get('year') else '')]
    md += ['',f'[Complete academic background, technical toolkit and research framework]({site}cv/)','','![Turning data into evidence](assets/github/footer.svg)','']
    from profile_awards import insert_distinction
    insert_distinction(md, root, site, 'en')
    (root/'README.md').write_text('\n'.join(md),encoding='utf-8',newline='\n')
