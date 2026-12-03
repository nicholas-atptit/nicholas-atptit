/** Isolated integration test: one publication edit must propagate to every output.
 * Never edits the owner's data, README, generated assets, dist, or PDF.
 */
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { existsSync, createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cache = join(root, '.cache');
await mkdir(cache, { recursive: true });
const fixture = await mkdtemp(join(cache, 'consistency-'));
const report = {
  test: 'shared-registry-isolated-consistency',
  passed: false,
  checks: [],
  sourceUnchanged: false,
};
const publicationPath = join(root, 'data', 'publications.json');
const identityPath = join(root, 'data', 'research_identity.json');
const profilePath = join(root, 'data', 'profile.json');
const identityBefore = createHash('sha256').update(await readFile(identityPath)).digest('hex');
const profileBefore = createHash('sha256').update(await readFile(profilePath)).digest('hex');
const sourceBefore = createHash('sha256')
  .update(await readFile(publicationPath))
  .digest('hex');
const scriptPython = process.env.PYTHON || 'python';
let server;
let browser;

function run(command, args, expectedSuccess = true) {
  const result = spawnSync(command, args, {
    cwd: fixture,
    encoding: 'utf8',
    env: { ...process.env, PYTHONIOENCODING: 'utf-8', ASTRO_TELEMETRY_DISABLED: '1' },
    windowsHide: true,
  });
  if (expectedSuccess && result.status !== 0)
    throw new Error(`${command} ${args.join(' ')} failed:\n${result.stdout}\n${result.stderr}`);
  if (!expectedSuccess)
    assert.notEqual(result.status, 0, 'Invalid isolated content must fail validation');
  return result;
}

try {
  for (const path of [
    'data',
    'src',
    'public',
    'scripts',
    'package.json',
    'astro.config.mjs',
    'tsconfig.json',
  ]) {
    await cp(join(root, path), join(fixture, path), { recursive: true });
  }
  // Reuse locked dependencies, while all source/build outputs remain isolated.
  await symlink(
    join(root, 'node_modules'),
    join(fixture, 'node_modules'),
    process.platform === 'win32' ? 'junction' : 'dir',
  );

  run(scriptPython, [join(fixture, 'scripts', 'validate_content.py')]);
  report.checks.push('Baseline registry validates in isolation');
  const alignmentPath = join(fixture, 'data', 'research_alignment.json');
  const alignmentBytes = await readFile(alignmentPath);
  const alignment = JSON.parse(alignmentBytes);
  alignment[0].P1 = 'Primary';
  await writeFile(alignmentPath, JSON.stringify(alignment));
  const rejection = run(scriptPython, [join(fixture, 'scripts', 'validate_content.py')], false);
  assert.match(rejection.stderr, /alignment/i);
  await writeFile(alignmentPath, alignmentBytes);
  report.checks.push('Incorrect qualitative alignment is rejected');

  const fixturePublications = join(fixture, 'data', 'publications.json');
  const publications = JSON.parse(await readFile(fixturePublications, 'utf8'));
  const marker = 'Registry consistency probe';
  publications[0].title = `${marker}: ${publications[0].title}`;
  publications[0].ownerAuthorPosition = 2;
  publications[0].contributionRole = 'Second Author';
  await writeFile(fixturePublications, JSON.stringify(publications, null, 2));
  const identityMarker = 'CanonicalIdentityProbe';
  const identity = JSON.parse(await readFile(join(fixture, 'data', 'research_identity.json'), 'utf8'));
  identity.title = `${identityMarker} ${identity.title}`;
  await writeFile(join(fixture, 'data', 'research_identity.json'), JSON.stringify(identity, null, 2));
  const profile = JSON.parse(await readFile(join(fixture, 'data', 'profile.json'), 'utf8'));
  profile.preferredName = 'CanonicalNameProbe';
  profile.tagline = 'CanonicalTaglineProbe.';
  await writeFile(join(fixture, 'data', 'profile.json'), JSON.stringify(profile, null, 2));

  // The intentional author-role mutation changes the derived first-author count.
  // It is a test fixture, so production baseline acceptance constraints are not run.
  run(scriptPython, [join(root, 'scripts', 'generate_profile.py'), '--root', fixture]);
  const readme = await readFile(join(fixture, 'README.md'), 'utf8');
  assert.ok(readme.includes(marker), 'README must contain the edited publication title');
  assert.ok(readme.includes(identityMarker), 'README must contain the canonical research identity');
  assert.match(readme, /2 first-author accepted records/);
  const svg = await readFile(join(fixture, 'assets', 'github', 'publication-01.svg'), 'utf8');
  assert.ok(svg.includes(marker), 'Publication SVG must update from the registry');
  report.checks.push('README, derived first-author count and SVG consume the changed publication');
  run(scriptPython, [join(root, 'scripts', 'generate_profile.py'), '--root', fixture]);
  assert.equal(
    await readFile(join(fixture, 'README.md'), 'utf8'),
    readme,
    'README generation must be deterministic',
  );
  assert.equal(
    await readFile(join(fixture, 'assets', 'github', 'publication-01.svg'), 'utf8'),
    svg,
    'SVG generation must be deterministic',
  );
  report.checks.push('README and SVG generation is byte-deterministic');

  run(process.execPath, [
    join(root, 'node_modules', 'astro', 'bin', 'astro.mjs'),
    'build',
    '--root',
    fixture,
  ]);
  const htmlPublications = await readFile(
    join(fixture, 'dist', 'publications', 'index.html'),
    'utf8',
  );
  const htmlCV = await readFile(join(fixture, 'dist', 'cv', 'index.html'), 'utf8');
  const htmlHome = await readFile(join(fixture, 'dist', 'index.html'), 'utf8');
  const htmlStatement = await readFile(join(fixture, 'dist', 'research', 'statement', 'index.html'), 'utf8');
  assert.ok(htmlPublications.includes(marker), 'Website publication library must update');
  assert.ok(htmlCV.includes(marker), 'Academic CV HTML must update');
  assert.match(htmlCV, /including 2 first-authored records/);
  assert.match(htmlHome, /data-metric="first-author"[^>]*>02</);
  for (const [label, html] of [['home hero', htmlHome], ['academic CV', htmlCV], ['research statement', htmlStatement]]) {
    assert.ok(html.includes(identityMarker), `${label} must derive its scientific identity from the canonical record`);
  }
  assert.ok(htmlHome.includes('CanonicalNameProbe'), 'Home branding must consume preferredName');
  assert.ok(htmlHome.includes('CanonicalTaglineProbe'), 'Home branding must consume the canonical tagline');
  report.checks.push('Canonical research identity updates hero, README, academic CV and research statement; preferred name and tagline update branding');
  report.checks.push(
    'Astro publication library, homepage metric and academic CV update consistently',
  );

  const mime = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
    '.png': 'image/png',
    '.pdf': 'application/pdf',
  };
  const dist = resolve(fixture, 'dist');
  server = createServer((request, response) => {
    const url = new URL(request.url || '/', 'http://localhost');
    if (!url.pathname.startsWith('/nicholas-atptit/')) {
      response.writeHead(404).end();
      return;
    }
    let target = resolve(dist, decodeURIComponent(url.pathname.slice('/nicholas-atptit/'.length)));
    if (url.pathname.endsWith('/')) target = join(target, 'index.html');
    if (!(target === dist || target.startsWith(dist + sep)) || !existsSync(target)) {
      response.writeHead(404).end();
      return;
    }
    response.setHeader('Content-Type', mime[extname(target)] || 'application/octet-stream');
    createReadStream(target).pipe(response);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  browser = await chromium.launch(process.platform === 'win32' ? { channel: 'chrome' } : {});
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${address.port}/nicholas-atptit/cv/`);
  await page.evaluate(() => document.fonts.ready);
  assert.ok((await page.locator('.cv-document').textContent()).includes(marker));
  await page.emulateMedia({ media: 'print' });
  const pdf = await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true });
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.length > 10_000, 'Edited CV produces a substantive PDF');
  report.checks.push(
    'The updated CV renders in real Chrome and generates a PDF from the edited content',
  );
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (server) await new Promise((done) => server.close(done));
  const sourceAfter = createHash('sha256')
    .update(await readFile(publicationPath))
    .digest('hex');
  const identityAfter = createHash('sha256').update(await readFile(identityPath)).digest('hex');
  const profileAfter = createHash('sha256').update(await readFile(profilePath)).digest('hex');
  report.sourceUnchanged = sourceBefore === sourceAfter && identityBefore === identityAfter && profileBefore === profileAfter;
  if (!report.sourceUnchanged) {
    report.passed = false;
    process.exitCode = 1;
    report.error = 'Real source changed during isolated test';
  }
  // Verify the final resolved target before recursive cleanup. Only our fresh
  // fixture under this workspace cache may be deleted; dependency symlink is not followed.
  assert.ok(resolve(fixture).startsWith(resolve(cache) + sep));
  await rm(fixture, { recursive: true, force: true });
  await mkdir(join(root, 'test-results'), { recursive: true });
  await writeFile(
    join(root, 'test-results', 'content-consistency.json'),
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(JSON.stringify(report, null, 2));
}
