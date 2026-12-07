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
const root =
  rootArgument >= 0
    ? resolve(process.argv[rootArgument + 1])
    : resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const base = '/nicholas-atptit/';
const pdfName = 'Luong-Minh-Quan-Academic-CV.pdf';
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
  const response = await page.goto(`${origin}${base}cv/`, { waitUntil: 'networkidle' });
  if (response?.status() !== 200) throw new Error('Built CV route did not return HTTP 200.');
  await page.locator('.cv-document').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await usePublicPrintLinks(page);
  await page.emulateMedia({ media: 'print', reducedMotion: 'reduce', colorScheme: 'light' });
  if (errors.length) throw new Error(`CV page errors: ${errors.join('; ')}`);
  const publicCV = resolve(root, 'public', 'cv');
  const distCV = resolve(dist, 'cv');
  await mkdir(publicCV, { recursive: true });
  await mkdir(distCV, { recursive: true });
  const pdfPath = resolve(publicCV, pdfName);
  const bytes = await page.pdf({
    path: pdfPath,
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
    tagged: true,
    outline: true,
    displayHeaderFooter: true,
    headerTemplate: '<div></div>',
    footerTemplate:
      '<div style="font-family:Arial,sans-serif;font-size:8px;color:#475569;width:100%;padding:0 17mm;display:flex;justify-content:space-between"><span>Luong Minh Quan · Academic CV</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    margin: { top: '15mm', right: '16mm', bottom: '18mm', left: '16mm' },
  });
  await copyFile(pdfPath, resolve(distCV, pdfName));
  for (const doc of [
    {route:'research/statement/',dir:'research',name:'Luong-Minh-Quan-Research-Statement.pdf',label:'Research Statement'},
    {route:'engineering/cv/',dir:'cv',name:'Luong-Minh-Quan-Engineering-CV.pdf',label:'Engineering CV'},
  ]) {
    await page.goto(`${origin}${base}${doc.route}`,{waitUntil:'networkidle'});
    await page.evaluate(() => document.fonts.ready);
    await usePublicPrintLinks(page);
    await page.emulateMedia({media:'print',reducedMotion:'reduce',colorScheme:'light'});
    const target=resolve(root,'public',doc.dir,doc.name);
    await mkdir(dirname(target),{recursive:true});
    await page.pdf({path:target,format:'A4',printBackground:true,preferCSSPageSize:true,tagged:true,outline:true,displayHeaderFooter:true,headerTemplate:'<div></div>',footerTemplate:`<div style="font-family:Arial;font-size:8px;color:#475569;width:100%;padding:0 17mm;display:flex;justify-content:space-between"><span>Luong Minh Quan · ${doc.label}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,margin:{top:'15mm',right:'16mm',bottom:'18mm',left:'16mm'}});
    await mkdir(resolve(dist,doc.dir),{recursive:true});
    await copyFile(target,resolve(dist,doc.dir,doc.name));
    console.log(`Generated ${doc.label} PDF from shared registry.`);
  }
  const profile = JSON.parse(await readFile(resolve(root, 'data', 'profile.json'), 'utf8'));
  const identity = JSON.parse(
    await readFile(resolve(root, 'data', 'research_identity.json'), 'utf8'),
  );
  const hero = await readFile(resolve(root, 'assets', 'github', 'hero-light.svg'), 'utf8');
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.emulateMedia({ media: 'screen', reducedMotion: 'reduce', colorScheme: 'light' });
  await page.setContent(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escape(profile.name)}</title><style>*{box-sizing:border-box}body{margin:0;background:#f8fafc;color:#0f172a;font-family:'Segoe UI',Arial,sans-serif;width:1200px;height:630px;overflow:hidden}svg{display:block;width:1200px;height:332px}.identity{padding:28px 40px 0;border-top:1px solid #e2e8f0}.identity h1{font-size:35px;line-height:1.22;letter-spacing:-1px;max-width:1040px;margin:0 0 18px}.identity p{font-size:20px;color:#475569;margin:0;line-height:1.5}.identity footer{font-family:monospace;color:#2563eb;font-size:14px;margin-top:26px}*{animation:none!important}</style></head><body>${hero}<section class="identity"><h1>${escape(identity.title)}</h1><p>${escape(identity.subtitle)}</p><footer>ACADEMIC PORTFOLIO / ${escape(profile.username)} / PTIT + NEU</footer></section></body></html>`,
  );
  await page.evaluate(() => document.fonts.ready);
  const socialPath = resolve(root, 'public', 'social-preview.png');
  await page.screenshot({ path: socialPath, type: 'png' });
  await copyFile(socialPath, resolve(dist, 'social-preview.png'));
  const receipt = {
    source: 'Built /nicholas-atptit/cv/ page consuming data/*.json',
    generatedAt: new Date().toISOString(),
    browser: browser.version(),
    browserChannel: channel ?? 'playwright-chromium',
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    pdf: `public/cv/${pdfName}`,
    socialImage: 'public/social-preview.png',
    socialImageSize: { width: 1200, height: 630 },
    pageErrors: errors,
  };
  const evidence = resolve(process.env.EVIDENCE_DIR || resolve(root, '.cache', 'evidence'));
  await mkdir(evidence, { recursive: true });
  await writeFile(
    resolve(evidence, 'cv-generation.json'),
    JSON.stringify(receipt, null, 2) + '\n',
  );
  console.log(`Generated ${receipt.pdf} (${bytes.length} bytes), copied into dist/cv/`);
  console.log(`SHA-256 ${receipt.sha256}`);
  console.log('Generated public/social-preview.png and dist/social-preview.png (1200 × 630)');
} finally {
  if (browser) await browser.close();
  await new Promise((resolveClosed) => server.close(resolveClosed));
}
