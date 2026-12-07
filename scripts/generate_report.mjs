import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const readJson = async (path) => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const report = await readJson('data/vnfinlake_report.json');
const vietnamese = await readJson('data/locales/vi/technical-report.json');
const detailPath = 'data/projects/vnfinlake.json';
const detail = await readJson(detailPath);
const fontPath = resolve(root, 'node_modules/@fontsource-variable/newsreader');
let headingFont = await readFile(resolve(fontPath, 'index.css'), 'utf8');
for (const [url, file] of headingFont.matchAll(/url\(\.\/(files\/[^)]+)\)/gu)) {
  const font = await readFile(resolve(fontPath, file));
  headingFont = headingFont.replace(url, `url(data:font/woff2;base64,${font.toString('base64')})`);
}
const escape = (text) => String(text).normalize('NFC').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const untranslated = new Set();
const invariantCells = /^(?:[\d,.]+(?:\s*\/\s*[\d,.]+)*(?: ms)?|HTTP 200|T\+\d+|VNFinLake V5\.0)$/u;

function textFor(locale, source) {
  if (/^\[\d+\]/u.test(source)) {
    return escape(locale === 'vi' ? source : source.replaceAll('[Trực tuyến]. Có tại:', '[Online]. Available at:')
      .replaceAll('(truy cập 03/12/2026)', '(accessed December 3, 2026)')
      .replace(/, tập (\d+), số (\d+), tr\. /gu, ', vol. $1, no. $2, pp. '));
  }
  if (locale === 'en' || source === 'VNFinLake V5.0') return escape(source);
  if (Object.hasOwn(vietnamese, source)) return escape(vietnamese[source]);
  if (invariantCells.test(source)) return escape(source.replace(/[.,]/gu, (character) => character === ',' ? '.' : ','));
  untranslated.add(source);
  return escape(source);
}

function linkUrls(text) {
  return text.replace(/https:\/\/[^\s<]+(?<![.,;:)])/gu, (url) => `<a href="${url}">${url}</a>`);
}

function render(locale) {
  const t = (source) => textFor(locale, source);
  const sections = report.pages.map((section, index) => {
    const heading = index === 0 ? 'h1' : 'h2';
    const className = index === 0 ? 'cover' : section.kicker.startsWith('REFERENCES') ? 'refs' : '';
    const paragraphs = section.paragraphs.map((paragraph) => `<p>${linkUrls(t(paragraph))}</p>`).join('');
    const bullets = section.bullets.length ? `<ul>${section.bullets.map((bullet) => `<li>${linkUrls(t(bullet))}</li>`).join('')}</ul>` : '';
    let table = '';
    if (section.table) {
      const headers = section.table.headers.map((header) => `<th scope="col">${t(header)}</th>`).join('');
      const rows = section.table.rows.map((row) => `<tr>${row.map((cell) => `<td>${t(cell)}</td>`).join('')}</tr>`).join('');
      table = `<table><thead><tr>${headers}</tr></thead><tbody>${rows}</tbody></table>`;
    }
    let diagram = '';
    if (section.diagram) {
      const paths = section.diagram.paths ?? [section.diagram.nodes];
      const flows = paths.map((path) => `<div class="flow">${path.map((node) => `<span>${t(node)}</span>`).join('<i aria-hidden="true">→</i>')}</div>`).join('');
      diagram = `<figure>${flows}<figcaption>${t(section.diagram.caption)}</figcaption></figure>`;
    }
    return `<article class="${className}" id="page-${index + 1}"><div class="kicker">${t(section.kicker)}</div><${heading}>${t(section.title)}</${heading}>${paragraphs}${bullets}${table}${diagram}</article>`;
  });
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><title>${t(report.title)}</title>
<style>
${headingFont}
@page { size: A4; margin: 18mm 18mm 20mm; }
* { box-sizing: border-box; }
body { margin: 0; color: #25231c; font: 11pt/1.55 Arial, sans-serif; }
article { break-after: page; }
article:last-child { break-after: auto; }
h1 { font: 32pt/1.08 'Newsreader Variable', serif; margin: 15mm 0 10mm; }
h2 { font: 25pt/1.2 'Newsreader Variable', serif; margin: 9mm 0 8mm; }
.kicker { font: 9pt monospace; letter-spacing: .08em; color: #10635c; border-bottom: 1px solid #d5d0c2; padding-bottom: 4mm; }
p { margin: 0 0 5mm; }
li { margin-bottom: 3mm; }
table { width: 100%; border-collapse: collapse; font-size: 10pt; margin: 7mm 0; }
td, th { padding: 3mm; text-align: left; vertical-align: top; border-bottom: 1px solid #d5d0c2; }
th { color: #10635c; }
.flow { display: flex; flex-wrap: wrap; align-items: center; gap: 3mm; }
.flow + .flow { margin-top: 2mm; }
.flow span { display: block; border: 1px solid #10635c; padding: 2.2mm; font-size: 10pt; max-width: 43mm; }
.flow i { font-style: normal; color: #10635c; }
figure { margin: 8mm 0; }
figcaption { font-size: 9pt; color: #55524a; margin-top: 4mm; }
.refs p { font-size: 9pt; line-height: 1.4; overflow-wrap: anywhere; margin-bottom: 4mm; }
.cover h1 { font-size: 44pt; }
.cover p:first-of-type { font-family: 'Newsreader Variable', serif; font-size: 18pt; color: #10635c; }
a { color: #10635c; }
</style></head><body>${sections.join('')}</body></html>`;
}

const editions = ['en', 'vi'].map((locale) => ({ locale, html: render(locale) }));
if (untranslated.size) throw new Error(`Missing Vietnamese report text:\n${[...untranslated].join('\n')}`);

const legacyPath = detail.technicalReport.path;
await mkdir(resolve(root, 'public/projects/vnfinlake'), { recursive: true });
await mkdir(resolve(root, 'dist/projects/vnfinlake'), { recursive: true });
await mkdir(resolve(root, '.cache'), { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'chrome' } : {}) });
const hashes = {};
try {
  const page = await browser.newPage();
  for (const { locale, html } of editions) {
    await writeFile(resolve(root, `.cache/public-report-${locale}.html`), html);
    await page.setContent(html);
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => document.fonts.ready);
    const path = legacyPath.replace(/\.pdf$/u, `-${locale.toUpperCase()}.pdf`);
    const publicPath = resolve(root, 'public', path);
    const label = locale === 'vi' ? 'Báo cáo kỹ thuật công khai rút gọn' : 'Condensed Public Technical Edition';
    const bytes = await page.pdf({
      path: publicPath, format: 'A4', printBackground: true, preferCSSPageSize: true, tagged: true,
      outline: true, displayHeaderFooter: true, headerTemplate: '<div></div>',
      footerTemplate: `<div style="font:8px Arial;color:#55524a;width:100%;padding:0 18mm;display:flex;justify-content:space-between"><span>VNFinLake V5.0 · ${label}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
      margin: { top: '18mm', right: '18mm', bottom: '20mm', left: '18mm' },
    });
    await copyFile(publicPath, resolve(root, 'dist', path));
    if (locale === 'en') {
      await copyFile(publicPath, resolve(root, 'public', legacyPath));
      await copyFile(publicPath, resolve(root, 'dist', legacyPath));
    }
    hashes[locale] = createHash('sha256').update(bytes).digest('hex');
    console.log(`${path} SHA-256 ${hashes[locale]}`);
  }
} finally {
  await browser.close();
}
detail.technicalReport.sha256 = hashes.en;
detail.technicalReport.vietnameseSha256 = hashes.vi;
await writeFile(resolve(root, detailPath), `${JSON.stringify(detail, null, 2)}\n`);
