import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const base = '/nicholas-atptit/';
const publications = JSON.parse(
  readFileSync(new URL('../data/publications.json', import.meta.url), 'utf8'),
) as Array<{
  id: string;
  title: string;
  venueShort: string;
  publicVisibility: boolean;
  pillars: string[];
  tracks: string[];
}>;
const projects = JSON.parse(
  readFileSync(new URL('../data/projects.json', import.meta.url), 'utf8'),
) as Array<{
  slug: string;
  title: string;
  publicVisibility: boolean;
  pillars: string[];
  tracks: string[];
}>;
const screenshotDir = process.env.SCREENSHOT_DIR || '.cache/screenshots';
const shot = (name: string) => resolve(screenshotDir, name);
mkdirSync(resolve(screenshotDir), { recursive: true });

async function settled(page: Page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => {
    await document.fonts.ready;
    // Trigger visible scroll reveals before taking a full-page screenshot.
    const step = Math.max(innerHeight * 0.8, 400);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      scrollTo({ top: y, behavior: 'instant' });
      await new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      );
    }
    scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForTimeout(250);
}

test('all public routes load with no browser errors or failed local requests', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('requestfailed', (request) => {
    // Firefox cancels a pending favicon request when the next navigation starts.
    if (request.url().endsWith('/favicon.svg') && request.failure()?.errorText === 'NS_BINDING_ABORTED') return;
    errors.push(`${request.method()} ${request.url()} ${request.failure()?.errorText}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  const routes = [
    '',
    'about/',
    'research/',
    'research/pillars/',
    'research/tracks/',
    'research/agenda/',
    'research/statement/',
    'publications/',
    'projects/',
    'experience/',
    'cv/',
    'contact/',
    ...projects.filter((p) => p.publicVisibility).map((p) => `projects/${p.slug}/`),
  ];
  for (const route of routes) {
    const response = await page.goto(base + route);
    expect(response?.status(), route).toBe(200);
    await expect(page.locator('main h1')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      new RegExp(`/nicholas-atptit/${route.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`),
    );
  }
  expect(errors).toEqual([]);
});

test('light is the initial theme, dark persists, and the keyboard reaches main content', async ({
  page,
  browserName,
}) => {
  await page.goto(base);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const theme = page.locator('#theme-toggle');
  await theme.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(theme).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await theme.click();
  await page.keyboard.press('Tab');
  // A fresh navigation gives the skip link the first keyboard stop.
  await page.goto(base + 'about/');
  // WebKit, like Safari, reaches links with Option/Alt+Tab unless the user changes a setting.
  // Playwright's WebKit does not tab to links at all, so only activation is checked there.
  if (browserName === 'webkit') await page.locator('.skip-link').focus();
  else await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('mobile menu opens, navigates and closes accessibly', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  const menu = page.locator('#menu-toggle');
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#navigation')).toBeVisible();
  await page
    .locator('#navigation')
    .getByRole('link', { name: 'Publications', exact: true })
    .click();
  await expect(page).toHaveURL(/\/publications\/$/);
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await menu.click();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
});

test('publication search, every filter, empty state, reset and sorting work', async ({ page }) => {
  await page.goto(base + 'publications/');
  const cards = page.locator('[data-publication]:visible');
  await expect(cards).toHaveCount(5);
  await page.locator('#publication-search').fill('missing disclosures');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toHaveAttribute('id', 'paper-05');
  await page.locator('#clear-filters').click();
  await page.locator('select[name="year"]').selectOption('2026');
  await page.locator('select[name="venue"]').selectOption('RIVF 2026');
  await page.locator('select[name="status"]').selectOption('accepted');
  await page.locator('select[name="role"]').selectOption('Second Author');
  await page.locator('select[name="pillar"]').selectOption('P1');
  await page.locator('select[name="track"]').selectOption('D');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toHaveAttribute('id', 'paper-02');
  await page.locator('select[name="status"]').selectOption('published');
  await expect(cards).toHaveCount(0);
  await expect(page.locator('#no-results')).toBeVisible();
  await expect(page.locator('#publication-count')).toContainText('0');
  await page.locator('#clear-filters').click();
  await expect(cards).toHaveCount(5);
  await expect(page.locator('#no-results')).toBeHidden();
  await page.locator('select[name="sort"]').selectOption('title');
  await expect(cards.locator('h3 a')).toHaveText(
    publications
      .filter((p) => p.publicVisibility)
      .map((p) => p.title)
      .sort((a, b) => a.localeCompare(b)),
  );
  await page.locator('select[name="sort"]').selectOption('venue');
  const venues = await cards.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-venue')));
  expect(venues).toEqual([...venues].sort((a, b) => String(a).localeCompare(String(b))));
  await page.locator('select[name="sort"]').selectOption('year-desc');
  await expect(cards).toHaveCount(5);
});

test('accepted-reference copy gives feedback', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Clipboard permission contract is Chromium-specific.');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(base + 'publications/#paper-05');
  const paper = page.locator('#paper-05');
  if (!(await paper.locator('details').evaluate((element) => element.hasAttribute('open'))))
    await paper.locator('summary').click();
  await paper.locator('.copy-reference').click();
  await expect(paper.locator('.copy-status')).toContainText(/copied/i);
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(publications.find((p) => p.id === 'paper-05')!.title);
  expect(copied).toContain('Accepted conference record');
});

test('alignment exposes approved qualitative relationships and related work', async ({ page }) => {
  await page.goto(base + 'research/tracks/');
  const module = page.locator('[data-alignment]');
  await module.locator('[data-track="D"]').click();
  await expect(module.locator('[data-track="D"]')).toHaveAttribute('aria-pressed', 'true');
  const relatedD =
    publications.filter((p) => p.publicVisibility && p.tracks.includes('D')).length +
    projects.filter((p) => p.publicVisibility && p.tracks.includes('D')).length;
  await expect(module.locator('.related-links a:visible')).toHaveCount(relatedD);
  await module.locator('[data-pillar="P3"]').click();
  await expect(module.locator('[data-pillar="P3"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(module.locator('#alignment-status')).toContainText(/P3|generalization/i);
  await module.locator('[data-reset]').click();
  await expect(module.locator('[aria-pressed="true"]')).toHaveCount(0);
  await expect(module.locator('.alignment-level')).toHaveCount(12);
  const trackC = page.locator('#track-C');
  if (await trackC.count()) await expect(trackC).toContainText(/long-term/i);
});

test('project deep links, CV PDF and print action are usable', async ({ page, request }) => {
  await page.goto(base + 'projects/');
  const first = projects.find((p) => p.publicVisibility)!;
  await page
    .getByRole('link', { name: new RegExp(first.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })
    .first()
    .click();
  await expect(page).toHaveURL(new RegExp(`/projects/${first.slug}/$`));
  await expect(page.locator('main')).toContainText(/limitations/i);
  await page.goto(base + 'cv/');
  const pdfLink = page.getByRole('link', { name: /Download PDF/i });
  await expect(pdfLink).toBeVisible();
  const pdf = await request.get((await pdfLink.getAttribute('href'))!);
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');
  await page.evaluate(() => {
    window.print = () => {
      document.documentElement.dataset.printInvoked = 'true';
    };
  });
  await page.locator('[data-print]').click();
  await expect(page.locator('html')).toHaveAttribute('data-print-invoked', 'true');
});

test('reduced motion pauses scientific animation and no-JavaScript keeps content usable', async ({
  browser,
}) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4321' + base);
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(
    true,
  );
  const activeAnimations = await page
    .locator('.evidence-visual')
    .evaluate(
      (element) =>
        element.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length,
    );
  expect(activeAnimations).toBe(0);
  expect(
    await page
      .locator('.evidence-svg')
      .evaluate((element) => (element as SVGSVGElement).animationsPaused()),
  ).toBe(true);
  await expect(page.locator('.evidence-svg')).toBeVisible();
  await context.close();
  const noJS = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const staticPage = await noJS.newPage();
  await staticPage.goto('http://127.0.0.1:4321' + base);
  await expect(staticPage.locator('main h1')).toBeVisible();
  await expect(staticPage.locator('.evidence-svg')).toBeVisible();
  await expect(staticPage.locator('#navigation a').first()).toBeVisible();
  await staticPage.goto('http://127.0.0.1:4321' + base + 'publications/');
  await expect(staticPage.locator('[data-publication]:visible')).toHaveCount(5);
  await noJS.close();
});

const viewports = [
  [1920, 1080],
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [360, 800],
] as const;
for (const [width, height] of viewports) {
  test(`responsive layout has no horizontal overflow at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const route of [
      '',
      'research/pillars/',
      'research/tracks/',
      'publications/',
      'projects/',
      'research/agenda/',
      'cv/',
    ]) {
      await page.goto(base + route);
      await settled(page);
      const dimensions = await page.evaluate(() => ({
        viewport: innerWidth,
        content: document.documentElement.scrollWidth,
      }));
      expect(dimensions.content, `${route} at ${width}px`).toBeLessThanOrEqual(
        dimensions.viewport + 1,
      );
      await expect(page.locator('main h1')).toBeVisible();
    }
    await page.goto(base);
    await settled(page);
    await page.screenshot({
      path: shot(`viewport-${width}x${height}.png`),
      fullPage: true,
      animations: 'disabled',
    });
  });
}

test('desktop, mobile and dark-theme review screenshots', async ({ page }) => {
  test.setTimeout(180_000);
  const scenes = [
    ['home', ''],
    ['research-pillars', 'research/pillars/'],
    ['research-tracks', 'research/tracks/'],
    ['publications', 'publications/'],
    ['projects', 'projects/'],
    ['research-agenda', 'research/agenda/'],
    ['academic-cv', 'cv/'],
    ['experience', 'experience/'],
    ['research-overview', 'research/'],
  ];
  for (const [device, width, height] of [
    ['desktop', 1440, 900],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const [name, route] of scenes) {
      await page.goto(base + route);
      await settled(page);
      await page.screenshot({
        path: shot(`${device}-${name}.png`),
        fullPage: true,
        animations: 'disabled',
      });
      if (name === 'home')
        await page
          .locator('.hero')
          .screenshot({ path: shot(`${device}-hero.png`), animations: 'disabled' });
      if (name === 'research-tracks')
        await page
          .locator('[data-alignment]')
          .screenshot({ path: shot(`${device}-alignment.png`), animations: 'disabled' });
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base);
  await page.locator('#theme-toggle').click();
  await settled(page);
  await page.screenshot({ path: shot('dark-home.png'), fullPage: true, animations: 'disabled' });
});

test('WCAG 2.1 AA automated accessibility checks on representative routes and dark mode', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const violations: Array<{
    route: string;
    id: string;
    impact: string | null | undefined;
    targets: string[];
  }> = [];
  for (const route of [
    '',
    'about/',
    'research/pillars/',
    'research/tracks/',
    'research/agenda/',
    'research/statement/',
    'publications/',
    'projects/',
    'experience/',
    'cv/',
    'contact/',
  ]) {
    await page.goto(base + route);
    await settled(page);
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    for (const violation of result.violations)
      violations.push({
        route,
        id: violation.id,
        impact: violation.impact,
        targets: violation.nodes.map((n) => n.target.join(' ')),
      });
  }
  await page.goto(base);
  await page.locator('#theme-toggle').click();
  await settled(page);
  const dark = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  for (const violation of dark.violations)
    violations.push({
      route: 'dark home',
      id: violation.id,
      impact: violation.impact,
      targets: violation.nodes.map((n) => n.target.join(' ')),
    });
  const { writeFileSync } = await import('node:fs');
  const evidence = resolve(process.env.EVIDENCE_DIR || '.cache/evidence');
  mkdirSync(evidence, { recursive: true });
  writeFileSync(resolve(evidence, 'axe-routes.json'), JSON.stringify({ violations }, null, 2));
  expect(violations).toEqual([]);
});
