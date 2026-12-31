"""Generate Vietnamese profile and diagram variants from canonical public content."""
from pathlib import Path
from xml.etree import ElementTree as ET
import json

SVG = 'http://www.w3.org/2000/svg'
XML = 'http://www.w3.org/XML/1998/namespace'
ET.register_namespace('', SVG)


def load_messages(root):
    messages = {}
    for path in sorted((root / 'data/locales/vi').glob('*.json')):
        if path.name != 'publication-titles.json':
            messages.update(json.loads(path.read_text(encoding='utf-8')))
    return messages


def generate_diagrams(root, messages):
    normalized = {source.casefold(): target for source, target in messages.items()}
    directories = [root / 'assets/github', root / 'public/projects']
    for directory in directories:
        for path in sorted(directory.rglob('*.svg')):
            if path.stem.endswith('-vi'):
                continue
            tree = ET.parse(path)
            svg = tree.getroot()
            svg.set(f'{{{XML}}}lang', 'vi')
            for child in svg.iter():
                tag = child.tag.removeprefix(f'{{{SVG}}}')
                source = (child.text or '').strip()
                if tag not in {'title', 'desc', 'text', 'tspan'} or not source:
                    continue
                translated = messages.get(source, normalized.get(source.casefold(), source))
                if ' · ' in source and translated == source:
                    translated = ' · '.join(messages.get(item, item) for item in source.split(' · '))
                if translated == source:
                    continue
                child.text = translated.upper() if source.isupper() else translated
                if path.stem == 'academic-background' and tag == 'text' and child.get('font-family', '').startswith('Georgia'):
                    # Standalone SVGs cannot rely on the site's bundled Vietnamese webfonts.
                    child.set('font-family', "'Segoe UI',Arial,sans-serif")
            path.with_stem(path.stem + '-vi').write_text(ET.tostring(svg, encoding='unicode') + '\n', encoding='utf-8', newline='\n')


def generate_readme(root, data, messages):
    profile = data['profile']
    identity = data['research_identity']
    engineering = json.loads((root / 'data/engineering.json').read_text(encoding='utf-8'))
    titles = json.loads((root / 'data/locales/vi/publication-titles.json').read_text(encoding='utf-8'))
    project_by_id = {p['id']: p for p in data['projects']}
    t = lambda source: messages.get(source, source)
    site = f'https://{profile["username"]}.github.io/{profile["username"]}/vi/'
    github_profile = root / 'README.md'
    english = github_profile.read_text(encoding='utf-8')
    switcher = '[English](README.md) | [Tiếng Việt](README.vi.md)'
    heading, remainder = english.split('\n', maxsplit=1)
    github_profile.write_text(f'{heading}\n\n{switcher}\n{remainder}', encoding='utf-8', newline='\n')

    def project_link(project):
        return f'[{t(project["title"])}]({site}projects/{project["slug"]}/)'

    rows = [heading, '', switcher, '',
        '<picture><source media="(prefers-color-scheme: dark)" srcset="assets/github/hero-dark-vi.svg"><img src="assets/github/hero-light-vi.svg" alt="Lương Minh Quân · Biến dữ liệu thành bằng chứng" width="1200"></picture>',
        '', f'# {profile["nativeName"]} — {profile["name"]}', '', f'**{t(identity["title"])}**', '',
        t(identity['subtitle']), '', f'**{t(engineering["identity"])}**', '', t(profile['tagline']), '',
        '## Giới thiệu', '', t(profile['introduction']), '', t(profile['summary']), '',
        f'[Trang web]({site}) · [Hồ sơ học thuật]({site}cv/) · [Định hướng nghiên cứu]({site}research/statement/) · [Kỹ thuật]({site}engineering/)',
        '', '## Hệ thống kỹ thuật tiêu biểu', '']
    for key in engineering['featured']:
        p = project_by_id[key]
        rows.extend([f'### {project_link(p)}', '', t(p['summary']), '', f'**{t(p["role"])}** · {t(p["status"])}', ''])
        if key == 'vnfinlake':
            rows.extend(['[Kiến trúc](assets/github/vnfinlake-architecture-vi.svg) · '
                f'[Báo cáo kỹ thuật]({site.removesuffix("vi/")}{p["technicalReportUrl"].replace(".pdf", "-VI.pdf")}) · '
                f'[Mã nguyên mẫu Sydney]({p["repositoryUrl"]})', '', t(p['artifactAvailability']), t(p['findings'][0]), ''])
        else:
            rows.extend([f'[Kho mã]({p["repositoryUrl"]})', '', t(p.get('releaseBoundary') or p['limitations'][0]), ''])
    rows.extend(['## Phần mềm nghiên cứu và ứng dụng', ''])
    for key in ['icue', 'vietnam-stock-qml', 'nexar-auto-pricer']:
        p = project_by_id[key]
        rows.extend([f'### {project_link(p)}', '', t(p['summary']), '', t(p['status']), '', t(p['limitations'][0]), ''])
    rows.extend(['## Định hướng và các trụ cột nghiên cứu', '', '![Định hướng nghiên cứu](assets/github/research-identity-vi.svg)', '', t(identity['question']), ''])
    for pillar in data['research_pillars']:
        rows.extend([f'**{pillar["id"]} — {t(pillar["title"])}**', '', t(pillar['question']), ''])
    rows.extend([f'[Hướng nghiên cứu]({site}research/tracks/) · [Chương trình nghiên cứu]({site}research/agenda/)', '', '## Công bố khoa học', ''])
    public = [record for record in data['publications'] if record['publicVisibility']]
    accepted = [record for record in public if record['acceptanceStatus'] == 'accepted']
    first = sum(record['ownerAuthorPosition'] == 1 for record in accepted)
    rows.extend([f'**{len(accepted)} công trình hội nghị được chấp nhận, trong đó có {first} ở vai trò tác giả thứ nhất.**', ''])
    for p in public:
        rows.extend([f'### [{p["title"]}]({site}publications/#{p["id"]})', '',
            f'*Nhan đề tiếng Việt:* {titles.get(p["id"], p["title"])}', '', '; '.join(p['authors'] or []), '',
            f'{p["venue"]} · {p["year"]} · {t(p["contributionRole"])} · {t(p.get("acceptanceDescription", "Accepted"))}.', ''])
        if p['presentationStatus'] == 'presented':
            rows.extend([' · '.join(t(part) for part in __import__('generate_v44').presented_parts(p)) + '.', ''])
        elif p['presentationStatus'] == 'scheduled':
            rows.extend([f'{t("Presentation scheduled")} · {t(p.get("presentationSchedule") or "")}.', ''])
        for link in p['resourceLinks']:
            rows.extend([f'[{t(link["label"])}]({link["url"]})', ''])
    rows.extend(['## Danh mục nghiên cứu và kỹ thuật', '',
        f'[Tất cả dự án]({site}projects/) · [Lịch sử kho mã]({site}engineering/lineage/)', ''])
    for p in data['projects']:
        if p['id'] not in engineering['featured'] and p['id'] not in {'icue', 'vietnam-stock-qml', 'nexar-auto-pricer'}:
            rows.append(f'- {project_link(p)}. {t(p["status"])}.')
    rows.extend(['', '## Năng lực kỹ thuật', '', '![Minh chứng năng lực kỹ thuật](assets/github/engineering-capabilities-vi.svg)', '',
        '| Năng lực | Minh chứng từ dự án |', '|---|---|'])
    for capability in engineering['capabilities']:
        examples = ', '.join(f'{project_link(project_by_id[record["projectId"]])} ({t(record["classification"])})' for record in capability['evidence'])
        rows.append(f'| {t(capability["title"])} | {examples} |')
    rows.extend(['', '## Học vấn', '', '![Chương trình đào tạo và học phần liên quan tại PTIT và NEU](assets/github/academic-background-vi.svg)', ''])
    for degree in data['education']:
        year, month = degree['expectedGraduation'].split('-')
        rows.extend([f'### {t(degree["institution"])} ({degree["abbreviation"]})', '', t(degree['degree']), ''])
        for detail in (degree.get('faculty'), degree.get('specialization')):
            if detail:
                rows.extend([t(detail), ''])
        rows.extend([f'Dự kiến tốt nghiệp tháng {int(month)}/{year}.', '', f'**{t("Relevant Coursework")}**', '',
                     ', '.join(t(data['coursework'][key]) for key in degree['coursework']) + '.', ''])
    rows.extend(['## Kinh nghiệm và hoạt động', ''])
    for job in data['experience']:
        rows.extend([f'### {t(job["title"])}', '', f'{t(job["organization"])} · {t(job["period"])}', ''])
        rows.extend('- ' + t(responsibility) for responsibility in job['responsibilities'])
        rows.append('')
    rows.extend(['## Đơn vị nghiên cứu', ''])
    for affiliation in data['affiliations']:
        rows.extend([f'**{t(affiliation["title"])} · {t(affiliation["organization"])}** · {t(affiliation["period"])}', '', t(affiliation['description']), ''])
    rows.extend(['## Ngoại ngữ và chứng chỉ', ''])
    for language in ('Vietnamese', 'English', 'French'):
        qualifications = [t(item['qualification']) + (f' ({item["year"]})' if item['year'] else '') for item in data['certifications'] if item['language'] == language]
        rows.append(f'- **{t(language)}** — ' + ', '.join(qualifications))
    rows.extend(['', '## Nguyên tắc và định hướng học thuật', ''])
    rows.extend(f'{index}. {t(principle)}' for index, principle in enumerate(data['research_principles'], 1))
    rows.extend(['', t(profile['academicDirection']), '', '## Liên hệ', ''])
    rows.extend(f'- [{t(link["label"])}]({link["url"]})' for link in data['links'])
    rows.extend(['', '![Biến dữ liệu thành bằng chứng](assets/github/footer-vi.svg)', ''])
    from profile_awards import insert_distinction
    insert_distinction(rows, root, site.removesuffix('vi/'), 'vi')
    (root / 'README.vi.md').write_text('\n'.join(rows), encoding='utf-8', newline='\n')


def generate_localized(root: Path, data):
    messages = load_messages(root)
    generate_diagrams(root, messages)
    generate_readme(root, data, messages)
