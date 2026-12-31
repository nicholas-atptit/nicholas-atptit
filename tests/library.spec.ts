import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const base = '/nicholas-atptit/';
const read = <T>(name: string) => JSON.parse(readFileSync(`data/${name}.json`, 'utf8')) as T;
const papers = read<{ id: string; slug: string; title: string; authors: string[]; publicationStatus: string; doi: string | null }[]>('publications');
type Record_ = { id: string; type: string; path?: string; publicationId: string | null; gallery?: string; role?: string; image: { path: string }[]; sharing: { status: string } };
const records = read<Record_[]>('artifacts');
const artifacts = records.filter((a) => a.sharing.status === 'established');
const published = (id: string) => artifacts.some((a) => a.id === id);
const prefixes = ['', 'vi/'];

test('every paper has a bilingual research record with authors and an honest citation', async ({ page, request }) => {
  test.setTimeout(120_000);
  expect(new Set(papers.map((p) => p.slug)).size).toBe(papers.length);
  for (const prefix of prefixes) {
    for (const paper of papers) {
      const response = await page.goto(`${base}${prefix}publications/${paper.slug}/`);
      expect(response?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveText(paper.title);
      await expect(page.locator('.record-authors')).toHaveText(paper.authors.join('; '));
      await expect(page.locator('.record-block')).toHaveCount(5);
      await expect(page.locator('a[href*="manuscript"], a[href^="https://doi.org/"]')).toHaveCount(0);
    }
  }
  for (const paper of papers) {
    const bib = await (await request.get(`${base}citations/${paper.slug}.bib`)).text();
    expect(bib.startsWith('@unpublished{')).toBe(true);
    expect(bib).toContain(paper.title.slice(0, 30));
    expect(bib).not.toMatch(/doi =|pages =|booktitle/);
  }
});

test('the award names both authors on every surface and no other paper carries it', async ({ page }) => {
  for (const prefix of prefixes) {
    await page.goto(`${base}${prefix}awards/`);
    const award = page.locator('#best-paper-award-defi-2026');
    await expect(award).toContainText('Luong Minh Quan; Nguyen Thi Nguyet Ha');
    await expect(award).toContainText('66');
    await expect(award.locator('[data-evidence="award-certificate"]')).toHaveCount(published('award-certificate') ? 1 : 0);
    await page.goto(`${base}${prefix}`);
    await expect(page.locator('[data-distinction]')).toContainText('Luong Minh Quan; Nguyen Thi Nguyet Ha');
    await expect(page.locator('[data-metric="best-paper"]')).toHaveText('01');
    await page.goto(`${base}${prefix}publications/`);
    await expect(page.locator('.publication .record-award')).toHaveCount(1);
    await expect(page.locator('#paper-05 .record-award')).toHaveCount(1);
  }
});

test('every published document downloads byte for byte', async ({ request }) => {
  for (const artifact of artifacts.filter((a) => a.path)) {
    const response = await request.get(`${base}${artifact.path}`);
    expect(response.status(), artifact.id).toBe(200);
    expect(response.headers()['content-type']).toContain('application/pdf');
    expect(createHash('sha256').update(await response.body()).digest('hex')).toBe(
      createHash('sha256').update(readFileSync(`public/${artifact.path}`)).digest('hex'),
    );
  }
});

test('files without established sharing eligibility are neither served nor linked', async ({ page, request }) => {
  const withheld = records.filter((a) => a.sharing.status !== 'established').flatMap((a) => [...a.image.map((v) => v.path), ...(a.path ? [a.path] : [])]);
  for (const path of withheld) expect((await request.get(`${base}${path}`)).status(), path).toBe(404);
  for (const prefix of prefixes) {
    for (const route of ['', 'awards/', 'conferences/', 'gallery/', ...papers.map((p) => `publications/${p.slug}/`)]) {
      await page.goto(`${base}${prefix}${route}`);
      const html = await page.content();
      expect(withheld.filter((path) => html.includes(path)), `${prefix}${route}`).toEqual([]);
    }
  }
});

test('lightbox opens, steps, zooms, closes with Escape and restores focus', async ({ page }) => {
  test.skip(artifacts.filter((a) => a.gallery).length < 2, 'No published gallery images to open.');
  await page.goto(`${base}gallery/`);
  // A poster is larger than its frame, so Zoom is offered.
  const first = page.locator('.gallery-grid [data-evidence="poster-rivf-103"] a[data-lightbox]');
  await first.focus();
  await page.keyboard.press('Enter');
  const dialog = page.locator('dialog.lightbox');
  await expect(dialog).toBeVisible();
  const image = dialog.locator('img');
  const source = await image.getAttribute('src');
  await page.keyboard.press('ArrowRight');
  await expect(image).not.toHaveAttribute('src', source!);
  await dialog.getByRole('button', { name: 'Zoom' }).click();
  await expect(dialog).toHaveClass(/is-zoomed/);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(first).toBeFocused();
});

test('gallery filters by category and keeps the choice in the address', async ({ page }) => {
  const items = artifacts.filter((a) => a.gallery);
  test.skip(items.length === 0, 'No published gallery images to filter.');
  for (const prefix of prefixes) {
    await page.goto(`${base}${prefix}gallery/`);
    await expect(page.locator('.gallery-grid .evidence:visible')).toHaveCount(items.length);
    for (const category of new Set(items.map((a) => a.gallery!))) {
      await page.locator(`[data-category-filter="${category}"]`).click();
      await expect(page.locator('.gallery-grid .evidence:visible')).toHaveCount(items.filter((a) => a.gallery === category).length);
      await expect(page).toHaveURL(new RegExp(`category=${category}`));
    }
  }
});

test('the reader loads a PDF only when asked, and downloads stay available without it', async ({ page, browser }) => {
  test.skip(!published('slides-defi'), 'The document used by this test is withheld.');
  await page.goto(`${base}publications/fail-closed-event-registry/`);
  const card = page.locator('[data-document="slides-defi"]');
  await expect(card.locator('iframe')).not.toHaveAttribute('src', /.+/);
  if (await page.evaluate(() => navigator.pdfViewerEnabled)) {
    await card.locator('[data-viewer]').click();
    await expect(card.locator('iframe')).toHaveAttribute('src', /defi-2026-event-registry-presentation\.pdf$/);
  }
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const staticPage = await context.newPage();
    await staticPage.goto(page.url());
    await expect(staticPage.locator('[data-document="slides-defi"] a[download]')).toBeVisible();
    await expect(staticPage.locator('[data-viewer]').first()).toBeHidden();
  } finally {
    await context.close();
  }
});

test('library pages pass automated accessibility checks in both themes and do not overflow', async ({ page }, info) => {
  test.setTimeout(240_000);
  const routes = ['awards/', 'conferences/', 'gallery/', ...papers.map((p) => `publications/${p.slug}/`), ''];
  for (const [width, height] of [[360, 800], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    for (const theme of ['light', 'dark']) {
      // Load pages already themed: switching in place lets colour transitions skew the contrast audit.
      await page.addInitScript((value) => localStorage.setItem('theme', value), theme);
      for (const prefix of prefixes) {
        for (const route of routes) {
          await page.goto(`${base}${prefix}${route}`);
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), `${prefix}${route}`).toBe(false);
          if (prefix === '' || width === 360) {
            const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
            expect(audit.violations, `${theme} ${width} ${prefix}${route}`).toEqual([]);
          }
          if (theme === 'light' || route === 'awards/') {
            await page.evaluate(async () => {
              for (const image of document.images) image.loading = 'eager';
              await Promise.all([...document.images].map((image) => image.decode()));
            });
            await page.screenshot({ path: info.outputPath(`${theme}-${width}-${prefix ? 'vi' : 'en'}-${route.replaceAll('/', '-') || 'home'}.png`), fullPage: true, animations: 'disabled' });
          }
        }
      }
    }
  }
});

// The header and metrics strip must hold at the in-between widths where they once broke.
for (const width of [360, 390, 621, 768, 851, 875, 1024, 1100, 1180, 1181, 1200, 1280, 1340, 1341, 1440]) {
  test(`header and metrics strip hold at ${width}px in both languages`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const prefix of prefixes) {
      await page.goto(`${base}${prefix}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), 'overflow').toBe(false);
      const heights = await page.locator('.site-header nav a:visible').evaluateAll((links) => links.map((a) => a.getBoundingClientRect().height));
      expect(Math.max(0, ...heights), 'wrapped navigation label').toBeLessThan(45);
      const boxes = await page.locator('.evidence-strip > div').evaluateAll((cells) => cells.map((c) => c.getBoundingClientRect()).map((r) => [r.width, r.top]));
      expect(new Set(boxes.map(([, top]) => Math.round(top!))).size, 'metrics on one row').toBe(1);
      expect(Math.min(...boxes.map(([w]) => w!)), 'squeezed metric').toBeGreaterThan(width > 620 ? 120 : 90);
      const labels = await page.locator('.hero-affiliation small').evaluateAll((items) => items.map((i) => i.getBoundingClientRect().height));
      expect(Math.max(...labels), 'wrapped affiliation label').toBeLessThan(24);
    }
  });
}

test('printed pages keep button labels legible and citations inside the page', async ({ page }) => {
  await page.emulateMedia({ media: 'print' });
  for (const prefix of prefixes) {
    await page.goto(`${base}${prefix}publications/${papers[0]!.slug}/`);
    const colours = await page.locator('.button').evaluateAll((items) => items.map((i) => getComputedStyle(i).color));
    expect(new Set(colours)).toEqual(new Set(['rgb(0, 0, 0)']));
    expect(await page.locator('pre').first().evaluate((pre) => pre.scrollWidth <= pre.clientWidth + 1)).toBe(true);
  }
});

test('each surface shows its curated evidence once, with plain captions', async ({ page }) => {
  const expected: [string, string[]][] = [
    ['', ['award-featured']],
    ['awards/', ['award-certificate', 'award-featured']],
    ['gallery/', ['attendance-defi', 'award-certificate', 'award-featured']],
    ['conferences/', ['attendance-defi', 'award-certificate', 'award-featured']],
    ['publications/fail-closed-event-registry/', ['attendance-defi', 'award-certificate', 'award-featured']],
  ];
  for (const prefix of prefixes) {
    for (const [route, ids] of expected) {
      await page.goto(`${base}${prefix}${route}`);
      const shown = await page.locator('main figure[data-evidence]').evaluateAll((f) => f.map((x) => x.getAttribute('data-evidence')!));
      expect(shown.filter((id) => /award|attendance/.test(id)).sort(), `${prefix}${route}`).toEqual(ids);
      const captions = (await page.locator('main figcaption, main .document-body').allTextContents()).join(' ');
      expect(captions).not.toMatch(/perspective|colou?r corrected|glare|original photograph|obscured|removed from this public copy|phối cảnh|vệt lóa|chỉnh sáng|lược bỏ|làm mờ/i);
    }
  }
});

test('evidence previews share one frame size at every width, without clipping certificates', async ({ page }) => {
  for (const [width, columns] of [[360, 1], [390, 1], [768, 2], [1024, 3], [1440, 3], [1920, 3]] as const) {
    await page.setViewportSize({ width, height: 900 });
    for (const prefix of prefixes) {
      await page.goto(`${base}${prefix}publications/fail-closed-event-registry/`);
      const frames = await page.locator('.evidence-grid figure > a').evaluateAll((a) => a.map((x) => x.getBoundingClientRect()).map((r) => ({ w: r.width, h: r.height, x: Math.round(r.x) })));
      expect(frames.length).toBe(3);
      for (const side of ['w', 'h'] as const) expect(Math.max(...frames.map((f) => f[side])) - Math.min(...frames.map((f) => f[side])), `frames at ${width}`).toBeLessThan(1);
      expect(Math.abs(frames[0]!.w / frames[0]!.h - 4 / 3)).toBeLessThan(0.02);
      expect(new Set(frames.map((f) => f.x)).size, `columns at ${width}`).toBe(columns);
      await expect(page.locator('[data-evidence="award-certificate"] img')).toHaveCSS('object-fit', 'contain');
    }
  }
});

test('the CIECI slides are the current deck and superseded files are gone', async ({ page, request }) => {
  await page.goto(`${base}publications/asean-excess-return-ranking/`);
  await expect(page.locator('[data-document="slides-cieci"] a[download]')).toHaveAttribute('href', /cieci-2026-asean-ranking-slides\.pdf$/);
  for (const path of ['library/documents/cieci-2026-asean-ranking-presentation.pdf', 'library/images/cieci-2026-asean-ranking-presentation-preview.webp',
    'library/images/defi-2026-best-paper-award-documentary-960.webp', 'library/images/defi-2026-best-paper-award-framed-839.webp']) {
    expect((await request.get(`${base}${path}`)).status(), path).toBe(404);
  }
});
