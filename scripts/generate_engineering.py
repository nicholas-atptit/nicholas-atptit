"""Original, deterministic engineering illustrations and profile sections.

All numbers originate in the public content registry. SVGs contain no scripts,
external images or requests; CSS motion has a reduced-motion resting state.
"""
import json
import textwrap
from html import escape
from pathlib import Path
from generate_profile import canvas, text, lines, label, PALETTE


def box(x, y, title, subtitle, width=320, color='blue'):
    title_lines=textwrap.wrap(title, width=27, break_long_words=False)
    title_svg=''.join(text(x+20,y+30+i*23,t,20,color,600) for i,t in enumerate(title_lines))
    return (f'<rect x="{x}" y="{y}" width="{width}" height="108" rx="4" fill="{PALETTE["surface"]}" stroke="{PALETTE[color]}"/>'
            + title_svg
            + lines(x+20,y+(80 if len(title_lines)>1 else 65),subtitle,36,15,19,'muted'))


def flow(path, color='teal'):
    return f'<path class="flow" d="{path}" fill="none" stroke="{PALETTE[color]}" stroke-width="2"/>'


def generate_engineering(root: Path, data: dict):
    v=json.loads((root/'data/projects/vnfinlake.json').read_text(encoding='utf-8'))
    out=root/'assets/github'; out.mkdir(parents=True,exist_ok=True)
    public=root/'public/projects'; public.mkdir(parents=True,exist_ok=True)
    assets={}
    body=label('VNFinLake / V5.0 / End-to-End System Architect & Developer')
    body+=text(38,111,'Financial data. Engineered end to end.',48,'ink',400,'serif')
    body+=text(40,154,'HANOI LOCAL ZONE + SINGAPORE / PRIVATE DATA LAKE / AUDITABLE FORECASTS',15,'teal',400,'mono')
    for i,m in enumerate(v['metrics']):
        x=40+(i%3)*390; y=226+(i//3)*120
        body+=text(x,y,f'{m["value"]:,}',40,'blue',400,'serif')+text(x,y+30,m['label'],17,'muted')
    body+=text(40,465,v['snapshotLabel'],15,'muted',400,'mono')
    assets['vnfinlake-hero.svg']=canvas('VNFinLake flagship engineering',v['snapshotLabel']+'; historical implementation scope, not live counters.',body,500)
    body=label('VNFinLake / Hanoi–Singapore architecture / illustrative system diagram')
    body+=text(40,93,'ACQUISITION',16,'teal',400,'mono')+text(440,93,'PRIVATE PROCESSING',16,'teal',400,'mono')+text(840,93,'DELIVERY',16,'teal',400,'mono')
    body+=flow('M360 172H440M360 320H400V172H440M760 172H840M760 320H800V172H840M600 226V266M1000 226V266')
    body+=box(40,118,'EC2 · Hanoi Local Zone','DNSE REST / on-demand worker')
    body+=box(40,266,'ECS Fargate · Singapore','DNSE WebSocket / persistent stream',color='teal')
    body+=box(440,118,'Amazon S3 + DynamoDB','Versioned lake / latest state')
    body+=box(440,266,'Step Functions + Lambda','Training / runtime checks / releases')
    body+=box(840,118,'CloudFront + API Gateway','HTTPS / read-only public API')
    body+=box(840,266,'React application','Bilingual analytics / visualization')
    body+=text(40,422,'Hanoi Local Zone extends Singapore (ap-southeast-1).',19,'ink')
    body+=text(40,455,'Identity: IAM / Cognito / Secrets Manager · Operations: EventBridge / ECR / CloudWatch',17,'muted')
    body+=text(40,489,'Illustrated flows are architectural, not live system telemetry.',14,'muted',400,'mono')
    assets['vnfinlake-architecture.svg']=canvas('Hanoi–Singapore financial infrastructure',v['overview'],body,520)
    body=label('MarketLab VN30 / Relational integrity / Conceptual ERD')
    body+=flow('M360 168H440M600 222V270M360 324H440M760 324H840M1000 222V270')
    body+=box(40,114,'Market · Industry · Stock','Security references / optional industry')
    body+=box(440,114,'Dataset · TradingDay','Dataset-specific trading calendar')
    body+=box(840,114,'ForecastModel · TargetDefinition','ModelRun: dataset + target + method')
    body+=box(40,270,'StockIndex · IndexMembership','Effective-dated membership')
    body+=box(440,270,'DailyPrice','Dataset + security + session')
    body+=box(840,270,'ForecastOrigin → Prediction','Run + origin / security + probability')
    body+=text(40,432,'13 tables / 73 columns / 16 foreign keys / Third Normal Form',24,'blue',400,'serif')
    body+=text(40,472,'ForecastOrigin separates TargetDate; eligibility requires mature, observed endpoints.',17,'muted')
    assets['marketlab-erd.svg']=canvas('MarketLab relational model','Conceptual ERD overview; composite relationships and all 13 tables are detailed in the case study.',body,520)
    body=label('RADAR-base / Proposed university research architecture / 2026')
    body+=text(40,95,'SECURE LAB CONNECTIVITY / LAN DNS / INTERNAL TLS / PRIVATE ROOT CA',16,'teal',400,'mono')
    body+=flow('M360 180H440M760 180H840M1000 234V270M840 324H760M440 324H360')
    body+=box(40,126,'IoMT devices','Android pairing / LabBox LAN')
    body+=box(440,126,'RADAR-base','Kubernetes microservices / Helm')
    body+=box(840,126,'Apache Kafka','PolarEcg Avro event streams')
    body+=box(840,270,'Kafka Connect','Custom MongoDB Sink connector')
    body+=box(440,270,'MongoDB','Proposed ECG record persistence')
    body+=box(40,270,'ECG dashboard','Proposed research monitoring')
    body+=text(40,435,'Kubernetes orchestration / One-command deployment / Offline artifact availability',20,'blue')
    body+=text(40,477,'Research proposal: completion and clinical validation are not established.',17,'muted')
    assets['radarbase-architecture.svg']=canvas('Proposed RADAR-base on Kubernetes','Proposed IoMT to RADAR-base, Kafka, custom sink, MongoDB and ECG dashboard with LAN trust and orchestration layers.',body,520)
    body=label('RIS and 6G / Conceptual scientific illustration / Literature-based research')
    body+=text(45,108,'Programming the propagation environment',38,'ink',400,'serif')
    body+=flow('M140 350L600 175L1060 350')
    body+='<path d="M140 350H1060" stroke="#6f6b60" stroke-width="2" stroke-dasharray="5 8" fill="none"/>'
    body+='<rect x="495" y="291" width="170" height="90" fill="#ece8de" stroke="#cdc6b6"/>'
    body+=text(580,341,'OBSTACLE',16,'#55524a',400,'mono',text_anchor='middle')
    for row in range(3):
        for col in range(8):
            x=500+col*25;y=140+row*22
            body+=f'<rect class="breath" x="{x}" y="{y}" width="18" height="15" rx="2" fill="{PALETTE["blue"]}" opacity="{.35+.06*col}"/>'
    body+=text(600,225,'Tunable RIS elements',19,'blue',400,'sans',text_anchor='middle')
    body+=text(600,253,'Phase / amplitude control',15,'muted',400,'mono',text_anchor='middle')
    body+='<path d="M140 285V385M105 385L140 285L175 385M105 320H175" fill="none" stroke="#1d4ed8" stroke-width="3"/>'
    body+='<rect x="1038" y="310" width="45" height="75" rx="7" fill="#ffffff" stroke="#10635c" stroke-width="3"/>'
    body+=text(140,423,'Base station',22,'ink',400,'sans',text_anchor='middle')+text(1060,423,'Receiver',22,'ink',400,'sans',text_anchor='middle')
    body+=text(290,255,'Reflected path',17,'teal')+text(740,381,'Direct path / possible blockage',16,'muted')
    body+=text(40,483,'Illustration only: no simulated gain, experiment or hardware result is asserted.',16,'muted')
    assets['ris-propagation.svg']=canvas('RIS direct and reflected propagation','A base station sends direct and reflected paths through tunable RIS elements toward a receiver around an obstacle. Conceptual scientific illustration.',body,520)
    for name,svg in assets.items():
        (out/name).write_text(svg,encoding='utf-8',newline='\n')
        target=(public/'vnfinlake'/name) if name.startswith('vnfinlake') else (public/name)
        target.parent.mkdir(parents=True,exist_ok=True);target.write_text(svg,encoding='utf-8',newline='\n')
    return len(assets)


def profile_sections(root: Path, data: dict, site: str):
    v=json.loads((root/'data/projects/vnfinlake.json').read_text(encoding='utf-8'))
    p=next(p for p in data['projects'] if p.get('flagship'))
    md=['## Flagship Engineering — VNFinLake','','![VNFinLake system scope and owner role](assets/github/vnfinlake-hero.svg)','',f'**{p["role"]}** · {p["version"]} · {p["status"]}','',p['contribution'],'',p['summary'],'',v['snapshotLabel'],'','| Recorded metric | Scope |','|---|---|']
    for m in v['metrics']:md.append(f'| {m["value"]:,} {m["label"]} | {m["scope"]} |')
    md+=['','![Hanoi Local Zone REST acquisition and Singapore streaming, processing and delivery](assets/github/vnfinlake-architecture.svg)','',v['overview'],'','Technology: '+ '; '.join(p['technologies'])+'.','','Random Walk had the lowest independent-test regression MAE at all four horizons. Component recovery, scheduled automation and browser freshness retain their documented limitations. Forecasts are research outputs and do not constitute investment recommendations.','',f'[Engineering case study]({site}projects/{p["slug"]}/) · [Repository]({p["repositoryUrl"]})'+(f' · [Live application]({p["applicationUrl"]})' if p.get('applicationAvailable') else ''),'','## Selected Engineering Projects','']
    for id,asset in [('marketlab-vn30','marketlab-erd')]:
        p=next(p for p in data['projects'] if p['id']==id)
        md += [f'### [{p["title"]}]({site}projects/{p["slug"]}/)','',f'![Conceptual {p["category"]} architecture](assets/github/{asset}.svg)','',p['summary'],'','; '.join(p['scope'])+'.','',p['limitations'][0]+' Public demonstration data are synthetic; the repository uses a custom restricted academic license.','',f'[Repository]({p["repositoryUrl"]})','']
    md+=['## University Research Projects','']
    for id,asset in [('radarbase-kubernetes','radarbase-architecture'),('ris-6g','ris-propagation')]:
        p=next(p for p in data['projects'] if p['id']==id)
        md += [f'### [{p["title"]}]({site}projects/{p["slug"]}/)','',f'![{p["category"]} conceptual illustration](assets/github/{asset}.svg)','',f'**{p["role"]}** · {p["projectCode"]} · {p["year"]}','',p['institution']+' · '+p['faculty']+'. Academic supervisor: '+p['supervisor']+'.','',p['status']+'. '+p['summary'],'',' '.join(p['limitations']),'']
    return md
