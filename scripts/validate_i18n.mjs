import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const require = createRequire(import.meta.url);
const { parse } = await import(pathToFileURL(require.resolve('@astrojs/compiler-rs')).href);
const json = async (path) => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const directory = 'data/locales/vi';
const titles = await json(`${directory}/publication-titles.json`);
const messages = new Map();
const conflicts = [];
for (const file of (await readdir(resolve(root, directory))).sort()) {
  if (!file.endsWith('.json') || file === 'publication-titles.json') continue;
  for (const [source, message] of Object.entries(await json(`${directory}/${file}`))) {
    if (messages.has(source) && messages.get(source) !== message) conflicts.push({ source, file });
    if (typeof message !== 'string' || !message.trim() || message !== message.normalize('NFC') || /[\p{L}]\?\p{L}|\?{2,}|\uFFFD/u.test(message)) {
      conflicts.push({ source, file, reason: 'Vietnamese value is blank, non-text, not NFC, or contains encoding damage' });
    }
    messages.set(source, message);
  }
}

const canonicalPublications = await json('data/publications.json');
const publicationIds = canonicalPublications.filter((record) => record.publicVisibility).map(({ id }) => id).sort();
if (JSON.stringify(Object.keys(titles).sort()) !== JSON.stringify(publicationIds)) {
  conflicts.push({ reason: 'Vietnamese publication titles must cover exactly the canonical public records' });
}
for (const [id, title] of Object.entries(titles)) {
  if (typeof title !== 'string' || !title.trim()) conflicts.push({ id, reason: 'Empty display title' });
}

const missing = new Map();
function requireMessage(message, file) {
  if (messages.has(message)) return;
  if (!missing.has(message)) missing.set(message, new Set());
  missing.get(message).add(file);
}

const codeFolders = ['src/pages', 'src/layouts', 'src/components'];
function visit(node, path) {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'CallExpression' && ['t', 'translate'].includes(node.callee?.name)) {
    const argument = node.arguments[0];
    if (argument?.type === 'Literal' && typeof argument.value === 'string') requireMessage(argument.value, path);
  }
  for (const value of Object.values(node)) visit(value, path);
}
for (const folder of codeFolders) {
  for (const file of await readdir(resolve(root, folder), { recursive: true })) {
    if (!file.endsWith('.astro')) continue;
    const path = resolve(root, folder, file);
    const parsed = await parse(await readFile(path, 'utf8'));
    visit(parsed.ast, relative(root, path).replaceAll('\\', '/'));
  }
}

const publicRecords = await json('data/projects.json');
for (const record of publicRecords.filter((project) => project.publicVisibility)) {
  for (const field of ['title', 'category', 'status', 'summary', 'problem', 'question', 'motivation', 'reproducibility', 'availability']) {
    if (record[field]) requireMessage(record[field], `projects.${record.id}.${field}`);
  }
  for (const field of ['scope', 'architecture', 'methodology', 'evaluation', 'findings', 'limitations', 'cvBullets', 'classifications']) {
    for (const message of record[field] ?? []) requireMessage(message, `projects.${record.id}.${field}`);
  }
}
for (const record of canonicalPublications.filter((paper) => paper.publicVisibility)) {
  for (const message of [record.summary, ...record.keywords, record.contributionRole]) requireMessage(message, `publications.${record.id}`);
  for (const { label } of record.resourceLinks) requireMessage(label, `publications.${record.id}.resourceLinks`);
}

const registryFields = {
  profile: ['tagline', 'headline', 'about', 'bio', 'introduction', 'summary', 'location', 'academicDirection'],
  research_identity: ['title', 'subtitle', 'introduction', 'question', 'positioning', 'summary', 'focus', 'objective'],
  research_pillars: ['title', 'shortTitle', 'question', 'description', 'themes', 'meaning'],
  research_tracks: ['title', 'shortTitle', 'question', 'status', 'direction', 'themes', 'description', 'label'],
  research_agenda: ['title', 'status', 'scope', 'summary', 'description'],
  research_alignment: ['description', 'meaning', 'summary'],
  research_progression: ['label', 'title', 'description', 'scope'],
  engineering: ['identity', 'title', 'section', 'sections', 'description', 'classification'],
  education: ['institution', 'degree', 'faculty', 'specialization'],
  experience: ['role', 'bullets', 'description'],
  affiliations: ['title', 'organization', 'status', 'description'],
};
function requireFields(value, fields, path, field = '') {
  if (Array.isArray(value)) {
    value.forEach((item, index) => requireFields(item, fields, `${path}.${index}`, field));
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) requireFields(item, fields, `${path}.${key}`, key);
  } else if (typeof value === 'string' && value && fields.includes(field)) {
    requireMessage(value, path);
  }
}
for (const [registry, fields] of Object.entries(registryFields)) {
  requireFields(await json(`data/${registry}.json`), fields, registry);
}
for (const [id, label] of Object.entries(await json('data/coursework.json'))) {
  requireMessage(label, `coursework.${id}`);
  if (messages.get(label) === label) conflicts.push({ id, reason: 'Coursework needs a Vietnamese display name' });
}

const report = { translations: messages.size, publicationTitles: Object.keys(titles).length,
  projectRecords: publicRecords.filter((project) => project.publicVisibility).length,
  missing: [...missing].map(([message, paths]) => ({ message, paths: [...paths].sort() })), conflicts };
if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
else console.log(`Vietnamese localization: ${report.translations} strings, ${report.publicationTitles} publication titles, ${report.projectRecords} projects, ${report.missing.length} missing, ${conflicts.length} conflicts.`);
if (!process.argv.includes('--report-only') && (missing.size || conflicts.length)) process.exitCode = 1;
