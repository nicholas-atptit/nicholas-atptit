import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, readFileSync } from 'node:fs';
const base = '/nicholas-atptit/';
const out = '.cache/screenshots/v42';
mkdirSync(out, { recursive: true });
const registry = JSON.parse(
  readFileSync(new URL('../data/projects.json', import.meta.url), 'utf8'),
) as Array<{ slug: string; classifications: string[] }>;

test('category and pillar filters intersect without duplicated projects', async ({ page }) => {
  await page.goto(base + 'projects/');
  for (const category of [
    'Flagship Engineering',
    'Financial Research',
    'University Research',
    'Database Engineering',
    'Cloud Computing',
    'Distributed Systems',
    'Telecommunications',
    'Coursework',
  ]) {
    await page.locator(`[data-category-filter="${category}"]`).click();
    await expect(page.locator('[data-project]:visible')).toHaveCount(
      registry.filter((p) => p.classifications.includes(category)).length,
    );
  }
  await page.locator('[data-project-filter="P3"]').click();
  await expect(page.locator('[data-project]:visible')).toHaveCount(0);
  await page.locator('[data-category-filter=""]').click();
  await expect(page.locator('[data-project]:visible')).toHaveCount(3);
  await page.locator('[data-project-filter=""]').click();
  await expect(page.locator('[data-project]:visible')).toHaveCount(registry.length);
});

test('flagship explorers, progressive detail and keyboard gallery work', async ({ page }) => {
  await page.goto(base + 'projects/vnfinlake/');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('[data-engineering-metric]')).toHaveCount(6);
  for (const flow of ['rest', 'stream', 'lake', 'ml', 'api', 'security', 'recovery']) {
    await page.locator(`[data-flow="${flow}"]`).click();
    await expect(page.locator(`[data-flow="${flow}"]`)).toHaveAttribute('aria-pressed', 'true');
    expect(await page.locator('.architecture-node.is-active').count()).toBeGreaterThan(0);
    await expect(page.locator('[data-flow-description]')).not.toBeEmpty();
    await page
      .locator('[data-explorer]')
      .screenshot({ path: `${out}/architecture-${flow}.png`, animations: 'disabled' });
  }
  for (let i = 0; i < 4; i++) {
    await page.locator(`[data-version="${i}"]`).click();
    await expect(page.locator(`[data-version-panel="${i}"]`)).toBeVisible();
    await expect(page.locator('[data-version-panel]:visible')).toHaveCount(1);
    await page
      .locator('[data-version-explorer]')
      .screenshot({ path: `${out}/timeline-${i}.png`, animations: 'disabled' });
    await page.locator(`[data-experiment="${i}"]`).click();
    await expect(page.locator(`[data-experiment-panel="${i}"]`)).toBeVisible();
    await page
      .locator('[data-experiment-explorer]')
      .screenshot({ path: `${out}/experiment-${i}.png`, animations: 'disabled' });
  }
  for (let i = 0; i < 13; i++) {
    await page.locator(`[data-ml-stage="${i}"]`).click();
    await expect(page.locator(`[data-ml-panel="${i}"]`)).toBeVisible();
  }
  for (let i = 0; i < 7; i++) {
    await page.locator(`[data-lake-layer="${i}"]`).click();
    await expect(page.locator(`[data-lake-panel="${i}"]`)).toBeVisible();
  }
  const trigger = page.locator('[data-gallery-open]').first();
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('dialog[open]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.locator('dialog[open] [data-gallery-close]').click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

const routes = [
  '',
  'projects/',
  'projects/vnfinlake/',
  'projects/marketlab-vn30/',
  'projects/radarbase-kubernetes/',
  'projects/ris-6g/',
  'cv/',
];
for (const [width, height] of [
  [1920, 1080],
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [360, 800],
]) {
  test(`engineering routes at ${width} × ${height}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const failures: string[] = [];
    page.on('pageerror', (e) => failures.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') failures.push(m.text());
    });
    page.on('requestfailed', (r) => failures.push(r.url()));
    page.on('response', (r) => {
      if (r.status() >= 400) failures.push(`${r.status()} ${r.url()}`);
    });
    for (const route of routes) {
      await page.goto(base + route);
      await page.evaluate(async () => {
        await document.fonts.ready;
        for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) {
          scrollTo({ top: y, behavior: 'instant' });
          await new Promise<void>((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done())),
          );
        }
        scrollTo({ top: 0, behavior: 'instant' });
      });
      await expect(page.locator('main h1')).toHaveCount(1);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      );
      expect(overflow, `${route} horizontal overflow at ${width}`).toBe(false);
      await expect
        .poll(() =>
          page
            .locator('img:visible')
            .evaluateAll((imgs) =>
              (imgs as HTMLImageElement[])
                .filter((i) => !i.complete || !i.naturalWidth)
                .map((i) => i.src),
            ),
        )
        .toEqual([]);
      await page.screenshot({
        path: `${out}/${route.replaceAll('/', '-') || 'home'}-${width}.png`,
        fullPage: true,
        animations: 'disabled',
      });
    }
    expect(failures).toEqual([]);
  });
}

test('new case studies have accessible light, dark and reduced-motion states', async ({ page }) => {
  for (const route of routes.slice(2, 6)) {
    await page.goto(base + route);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
      const scan = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      expect(scan.violations, route + ' ' + theme).toEqual([]);
      await page.screenshot({
        path: `${out}/${route.replaceAll('/', '-')}${theme}.png`,
        fullPage: true,
        animations: 'disabled',
      });
    }
    expect(
      await page.evaluate(
        () => document.getAnimations().filter((a) => a.playState === 'running').length,
      ),
    ).toBe(0);
  }
  await page.goto(base + 'projects/marketlab-vn30/');
  await page.locator('.erd-details summary').click();
  await expect(page.locator('.erd-details tbody tr')).toHaveCount(13);
});
