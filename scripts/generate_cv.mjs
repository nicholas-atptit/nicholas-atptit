/** Produce the public CV PDF and social image from the built static website.
 * Uses an isolated loopback server on an ephemeral port; no running preview is needed.
 * Windows uses installed Chrome by default. Linux CI uses Playwright Chromium.
 */
import { createServer } from 'node:http';
import { readFile, stat, mkdir, copyFile, writeFile } from 'node:fs/promises';
import { resolve, dirname, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import astroConfig from '../astro.config.mjs';

const rootArgument = process.argv.indexOf('--root');
const cvOnly = process.argv.includes('--cv-only');
const root =
  rootArgument >= 0
    ? resolve(process.argv[rootArgument + 1])
    : resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const base = '/nicholas-atptit/';
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.pdf': 'application/pdf',
  '.ico': 'image/x-icon',
};
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

const usePublicPrintLinks = (page) => page.evaluate((site) => {
  for (const link of document.querySelectorAll('a[href]')) {
    if (link.getAttribute('href').startsWith('#')) continue;
    const destination = new URL(link.href);
    if (destination.origin !== location.origin) continue;
    link.href = new URL(destination.pathname + destination.search + destination.hash, site).href;
  }
}, astroConfig.site);

await stat(resolve(dist, 'cv', 'index.html')).catch(() => {
  throw new Error('Built CV page is missing. Run npm run build before npm run cv.');
});
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    if (!pathname.startsWith(base)) {
      response.writeHead(404).end('Not found');
      return;
    }
    let path = resolve(dist, pathname.slice(base.length));
    if (path !== dist && !path.startsWith(dist + sep)) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    const info = await stat(path);
    if (info.isDirectory()) path = resolve(path, 'index.html');
    const bytes = await readFile(path);
    response
      .writeHead(200, {
        'Content-Type': mime[extname(path)] ?? 'application/octet-stream',
        'Cache-Control': 'no-store',
      })
      .end(bytes);
  } catch {
    response.writeHead(404).end('Not found');
  }
});
await new Promise((accept, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', accept);
});
const address = server.address();
const origin = `http://127.0.0.1:${address.port}`;
const channel =
  process.env.PLAYWRIGHT_CHANNEL || (process.platform === 'win32' ? 'chrome' : undefined);
let browser;
try {
  browser = await chromium.launch({ headless: true, ...(channel ? { channel } : {}) });
  const page = await browser.newPage({
    viewport: { width: 1200, height: 900 },
    reducedMotion: 'reduce',
    colorScheme: 'light',
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const documents = [];
  const editions = [
    { route: 'cv/', dir: 'cv', name: 'Academic-CV', labels: ['Academic CV', 'Hồ sơ học thuật'] },
    { route: 'research/statement/', dir: 'research', name: 'Research-Statement', labels: ['Research Statement', 'Định hướng nghiên cứu'] },
    { route: 'engineering/cv/', dir: 'cv', name: 'Engineering-CV', labels: ['Engineering CV', 'Hồ sơ năng lực kỹ thuật'] },
  ];
  for (const doc of editions.filter(({ dir }) => !cvOnly || dir === 'cv')) {
    await mkdir(resolve(root, 'public', doc.dir), { recursive: true });
    await mkdir(resolve(dist, doc.dir), { recursive: true });
    for (const [index, locale] of ['en', 'vi'].entries()) {
      const route = `${locale === 'vi' ? 'vi/' : ''}${doc.route}`;
      const response = await page.goto(`${origin}${base}${route}`, { waitUntil: 'networkidle' });
      if (response?.status() !== 200) throw new Error(`Built document route failed: ${route}`);
      await page.locator('main h1').waitFor();
      if ((await page.locator('html').getAttribute('lang')) !== locale) throw new Error(`Unexpected document language: ${route}`);
      await page.evaluate(() => document.fonts.ready);
      await usePublicPrintLinks(page);
      await page.emulateMedia({ media: 'print', reducedMotion: 'reduce', colorScheme: 'light' });
      if (errors.length) throw new Error(`Document page errors: ${errors.join(', ')}`);
      const filename = `Luong-Minh-Quan-${doc.name}-${locale.toUpperCase()}.pdf`;
      const target = resolve(root, 'public', doc.dir, filename);
      const name = locale === 'vi' ? 'Lương Minh Quân' : 'Luong Minh Quan';
      const bytes = await page.pdf({
        path: target, format: 'A4', printBackground: true, preferCSSPageSize: true,
        tagged: true, outline: true, displayHeaderFooter: true, headerTemplate: '<div></div>',
        footerTemplate: `<div style="font-family:Arial,sans-serif;font-size:8px;color:#475569;width:100%;padding:0 17mm;display:flex;justify-content:space-between"><span>${name} · ${doc.labels[index]}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
        margin: { top: '15mm', right: '16mm', bottom: '18mm', left: '16mm' },
      });
      await copyFile(target, resolve(dist, doc.dir, filename));
      if (locale === 'en') {
        const alias = filename.replace('-EN.pdf', '.pdf');
        await copyFile(target, resolve(root, 'public', doc.dir, alias));
        await copyFile(target, resolve(dist, doc.dir, alias));
      }
      documents.push({ route, locale, path: `public/${doc.dir}/${filename}`, bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex') });
      console.log(`Generated ${filename}.`);
    }
  }
  const socialImages = [];
  if (!cvOnly) {
    const profile = JSON.parse(await readFile(resolve(root, 'data', 'profile.json'), 'utf8'));
    const identity = JSON.parse(
      await readFile(resolve(root, 'data', 'research_identity.json'), 'utf8'),
    );
    const translations = {
      ...JSON.parse(await readFile(resolve(root, 'data', 'locales', 'vi', 'research.json'), 'utf8')),
      ...JSON.parse(await readFile(resolve(root, 'data', 'locales', 'vi', 'common.json'), 'utf8')),
    };
    await page.setViewportSize({ width: 1200, height: 630 });
    await page.emulateMedia({ media: 'screen', reducedMotion: 'reduce', colorScheme: 'light' });
    for (const locale of ['en', 'vi']) {
      const suffix = locale === 'vi' ? '-vi' : '';
      const hero = await readFile(resolve(root, 'assets', 'github', `hero-light${suffix}.svg`), 'utf8');
      const name = locale === 'vi' ? profile.nativeName : profile.name;
      const title = locale === 'vi' ? translations[identity.title] || identity.title : identity.title;
      const subtitle = locale === 'vi' ? translations[identity.subtitle] : identity.subtitle;
      const footer = locale === 'vi' ? 'HỒ SƠ HỌC THUẬT' : 'ACADEMIC PORTFOLIO';
      const affiliationLabel =
        locale === 'vi'
          ? 'PTIT / HƯỚNG DẪN HỌC THUẬT TẠI NEU'
          : 'PTIT / NEU ACADEMIC MENTORSHIP';
      await page.setContent(
        `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><title>${escape(name)}</title><style>*{box-sizing:border-box}body{margin:0;background:#f8fafc;color:#0f172a;font-family:'Segoe UI',Arial,sans-serif;width:1200px;height:630px;overflow:hidden}svg{display:block;width:1200px;height:332px}.identity{padding:28px 40px 0;border-top:1px solid #e2e8f0}.identity h1{font-size:35px;line-height:1.22;letter-spacing:-1px;max-width:1040px;margin:0 0 18px}.identity p{font-size:20px;color:#475569;margin:0;line-height:1.5}.identity footer{font-family:monospace;color:#2563eb;font-size:14px;margin-top:26px}*{animation:none!important}</style></head><body>${hero}<section class="identity"><h1>${escape(title)}</h1><p>${escape(subtitle)}</p><footer>${footer} / ${escape(profile.username)} / ${affiliationLabel}</footer></section></body></html>`,
      );
      await page.evaluate(() => document.fonts.ready);
      const socialName = `social-preview${suffix}.png`;
      const socialPath = resolve(root, 'public', socialName);
      await page.screenshot({ path: socialPath, type: 'png' });
      await copyFile(socialPath, resolve(dist, socialName));
      socialImages.push(`public/${socialName}`);
    }
    console.log('Generated English and Vietnamese social preview images (1200 × 630).');
  }
  const receipt = {
    source: 'Built English and Vietnamese document routes from the shared registry',
    generatedAt: new Date().toISOString(),
    browser: browser.version(),
    browserChannel: channel ?? 'playwright-chromium',
    documents,
    socialImages,
    ...(socialImages.length && { socialImageSize: { width: 1200, height: 630 } }),
    pageErrors: errors,
  };
  const evidence = resolve(process.env.EVIDENCE_DIR || resolve(root, '.cache', 'evidence'));
  await mkdir(evidence, { recursive: true });
  await writeFile(
    resolve(evidence, 'cv-generation.json'),
    JSON.stringify(receipt, null, 2) + '\n',
  );
} finally {
  if (browser) await browser.close();
  await new Promise((resolveClosed) => server.close(resolveClosed));
}
