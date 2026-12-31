import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const base = '/nicholas-atptit/';
const projects = JSON.parse(readFileSync('data/projects.json', 'utf8')) as { id: string; slug: string; publicVisibility: boolean }[];
const papers = JSON.parse(readFileSync('data/publications.json', 'utf8')) as { slug: string; publicVisibility: boolean }[];
const routeNames = ['', 'about/', 'contact/', 'experience/', 'cv/', 'engineering/', 'engineering/lineage/', 'engineering/cv/',
  'publications/', 'awards/', 'conferences/', 'gallery/', 'projects/', 'research/', 'research/agenda/', 'research/pillars/', 'research/statement/', 'research/tracks/',
  ...projects.filter((project) => project.publicVisibility).map((project) => `projects/${project.slug}/`),
  ...papers.filter((paper) => paper.publicVisibility).map((paper) => `publications/${paper.slug}/`)];
const viewports = [[1920, 1080], [1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 800]] as const;
const majorRoutes = ['', 'research/', 'research/pillars/', 'research/tracks/', 'research/statement/', 'engineering/', 'publications/',
  'projects/', 'projects/vnfinlake/', 'projects/marketlab-vn30/', 'cv/', 'engineering/cv/', 'awards/', 'conferences/', 'gallery/',
  'publications/fail-closed-event-registry/', 'publications/point-in-time-universe-benchmark/'];

test('English and Vietnamese routes use reciprocal SEO metadata and the same project IDs', async ({ page, request }) => {
  test.setTimeout(120_000);
  const origin = 'https://nicholas-atptit.github.io';
  const sitemap = await (await request.get(`${base}sitemap.xml`)).text();
  expect([...sitemap.matchAll(/<loc>/gu)].length).toBe(routeNames.length * 2);
  for (const [locale, prefix] of [['en', ''], ['vi', 'vi/']]) {
    const projectLinks = await (await request.get(`${base}${prefix}projects/`)).text();
    expect([...projectLinks.matchAll(/data-project-id="([^"]+)"/gu)].map((match) => match[1]).sort()).toEqual(
      projects.filter((project) => project.publicVisibility).map(({ id }) => id).sort(),
    );
    for (const route of routeNames) {
      const response = await page.goto(`${base}${prefix}${route}`);
      expect(response?.status()).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${origin}${base}${prefix}${route}`);
      await expect(page.locator('link[hreflang=en]')).toHaveAttribute('href', `${origin}${base}${route}`);
      await expect(page.locator('link[hreflang=vi]')).toHaveAttribute('href', `${origin}${base}vi/${route}`);
      await expect(page.locator('link[hreflang=x-default]')).toHaveAttribute('href', `${origin}${base}${route}`);
    }
  }
});

test('language navigation preserves location and works without JavaScript', async ({ page, browser }) => {
  await page.goto(`${base}projects/vnfinlake/#benchmark`);
  const vietnamese = page.getByRole('link', { name: 'Tiếng Việt' });
  await vietnamese.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${base}vi/projects/vnfinlake/#benchmark`);
  await expect(vietnamese).toHaveAttribute('aria-current', 'true');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('preferred-language'))).toBe('vi');
  await page.goto(`${base}publications/?venue=RIVF+2026&sort=title`);
  await vietnamese.click();
  await expect(page).toHaveURL(/\/vi\/publications\/\?venue=RIVF\+2026&sort=title/u);
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });
  try {
    const staticPage = await context.newPage();
    const origin = new URL(page.url()).origin;
    await staticPage.goto(`${origin}${base}vi/research/statement/`);
    await staticPage.getByRole('link', { name: 'English' }).click();
    await expect(staticPage).toHaveURL(`${origin}${base}research/statement/`);
  } finally {
    await context.close();
  }
});

test('Vietnamese searches normalize accents and preserve publication facts and citation titles', async ({ page }) => {
  await page.goto(`${base}vi/publications/`);
  await expect(page.locator('article[data-publication]')).toHaveCount(5);
  const search = page.locator('#publication-search');
  for (const term of ['xếp hạng lợi suất vượt trội', 'xep hang loi suat vuot troi', 'Cross-Sectional Excess-Return Ranking']) {
    await search.fill(term);
    await expect(page.locator('article[data-publication]:visible')).toHaveCount(1);
    await expect(page.locator('article[data-publication]:visible')).toHaveAttribute('id', 'paper-01');
  }
  await expect(page.locator('#paper-01 .copy-reference')).toHaveAttribute('data-reference', /^Cross-Sectional Excess-Return Ranking/u);
  await page.goto(`${base}vi/projects/`);
  await page.locator('#project-search').fill('co so du lieu tai chinh');
  await expect(page.locator('[data-project-id=marketlab-vn30]')).toBeVisible();
  await page.locator('#project-search').fill('MongoDB');
  await expect(page.locator('[data-project-id=radarbase-kubernetes]')).toBeVisible();
});

test('rendered research records and VNFinLake values agree across locales', async ({ page }) => {
  const site = JSON.parse(readFileSync('data/projects/vnfinlake.json', 'utf8')) as { metrics: { id: string; value: number }[] };
  const views = [];
  for (const prefix of ['', 'vi/']) {
    await page.goto(`${base}${prefix}publications/`);
    const publications = await page.locator('article[data-publication]').evaluateAll((articles) => articles.map((item) => {
      const paper = item as HTMLElement;
      return {
        id: paper.id, year: paper.dataset.year, venue: paper.dataset.venue, role: paper.dataset.role,
        status: paper.dataset.status, pillars: paper.dataset.pillars, tracks: paper.dataset.tracks,
        authors: paper.querySelector('.pub-authors')?.textContent?.trim(),
        citation: paper.querySelector('[data-reference]')?.getAttribute('data-reference'),
      };
    }));
    expect(publications).toHaveLength(5);
    await page.goto(`${base}${prefix}projects/`);
    const projectFacts = await page.locator('[data-project-id]').evaluateAll((articles) => articles.map((item) => {
      const project = item as HTMLElement;
      return { id: project.dataset.projectId, pillars: project.dataset.pillars, classes: project.dataset.categories,
        repositories: [...project.querySelectorAll('a[href^="https://github.com/"]')].map((link) => link.getAttribute('href')) };
    }));
    await page.goto(`${base}${prefix}projects/vnfinlake/`);
    for (const { id, value } of site.metrics) {
      await expect(page.locator(`[data-engineering-metric="${id}"] strong`).first()).toHaveText(value.toLocaleString(prefix ? 'vi-VN' : 'en-US'));
    }
    const experiments = await page.locator('[data-experiment-panel]').evaluateAll((panels) => panels.map((panel) =>
      [...panel.querySelectorAll('td')].map(({ textContent }) => textContent?.match(/\d+(?:[.,]\d+)?/gu)?.map((number) => number.replace(',', '.')) ?? []),
    ));
    expect(experiments).toHaveLength(4);
    views.push({ publications, projectFacts, experiments });
  }
  expect(views[1]).toEqual(views[0]);
});

for (const [width, height] of viewports) {
  test(`bilingual layout at ${width} × ${height}`, async ({ page }, info) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height });
    for (const prefix of ['', 'vi/']) {
      for (const route of majorRoutes) {
        const response = await page.goto(`${base}${prefix}${route}`);
        expect(response?.status()).toBe(200);
        await expect(page.locator('main h1')).toBeVisible();
        await expect(page.getByRole('link', { name: 'Tiếng Việt' })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), `${prefix}${route}`).toBe(false);
        if (width === 1440 || width === 390) {
          if (['', 'engineering/', 'projects/vnfinlake/', 'research/statement/'].includes(route)) {
            await page.evaluate(async () => {
              await document.fonts.ready;
              for (const image of document.images) image.loading = 'eager';
              await Promise.all([...document.images].map((image) => image.decode()));
            });
            await page.screenshot({ path: info.outputPath(`${prefix === 'vi/' ? 'vi' : 'en'}-${route.replaceAll('/', '-') || 'home'}.png`), fullPage: true, animations: 'disabled' });
          }
        }
      }
    }
  });
}

test('Vietnamese keyboard controls, themes and accessibility remain available', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}vi/`);
  await page.getByRole('button', { name: 'Mở trình đơn' }).click();
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Kỹ thuật' }).click();
  await expect(page).toHaveURL(`${base}vi/engineering/`);
  await page.locator('[data-capability-filter]').selectOption('distributed');
  await expect(page.locator('[data-capability]:visible')).toHaveCount(1);
  for (const route of ['', 'engineering/', 'projects/vnfinlake/', 'publications/']) {
    await page.goto(`${base}vi/${route}`);
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([]);
  }
  await page.getByRole('button', { name: 'Dùng giao diện tối' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Dùng giao diện sáng' })).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([]);
});

test('each localized document route delivers its matching reviewed PDF', async ({ page, request }) => {
  for (const prefix of ['', 'vi/']) {
    for (const [route, type] of [['cv/', 'Academic-CV'], ['engineering/cv/', 'Engineering-CV'], ['research/statement/', 'Research-Statement'], ['projects/vnfinlake/', 'Technical-Report']]) {
      await page.goto(`${base}${prefix}${route}`);
      const link = page.locator(`main a[download][href*="${type}"]`).first();
      const path = await link.getAttribute('href');
      expect(path).not.toBeNull();
      expect(path?.endsWith(prefix ? '-VI.pdf' : '.pdf')).toBe(true);
      const response = await request.get(path!);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/pdf');
      const relativePath = path!.slice(base.length);
      expect(createHash('sha256').update(await response.body()).digest('hex')).toBe(
        createHash('sha256').update(readFileSync(`public/${relativePath}`)).digest('hex'),
      );
    }
  }
});
