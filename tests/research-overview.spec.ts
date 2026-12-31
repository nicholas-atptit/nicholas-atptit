import {test, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

test('research schedule shows confirmed schedule without implying completed presentation', async ({page}) => {
  test.setTimeout(90_000);
  mkdirSync(resolve(process.env.SCREENSHOT_DIR || '.cache/screenshots'), {recursive: true});
  mkdirSync(resolve(process.env.EVIDENCE_DIR || '.cache/evidence'), {recursive: true});
  const findings: Array<{viewport: string; violations: unknown[]}> = [];
  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]] as const) {
    await page.setViewportSize({width, height});
    await page.goto('/nicholas-atptit/research/');
    await page.waitForLoadState('networkidle');
    await page.evaluate(async () => {
      await document.fonts.ready;
      for (let top = 0; top < document.documentElement.scrollHeight; top += Math.max(innerHeight * 0.8, 400)) {
        scrollTo({top, behavior: 'instant'});
        await new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
      }
      scrollTo({top: 0, behavior: 'instant'});
    });
    await page.waitForTimeout(250);
    const timeline = page.locator('.recorded-timeline');
    // Dated entries in order: the DS Lab affiliation start (month precision) and the DEFI presentation.
    await expect(timeline.locator('time')).toHaveText(['December 2026', 'December 30, 2026']);
    expect(await timeline.locator('time').evaluateAll(items => items.map(item => item.getAttribute('datetime')))).toEqual(['2026-12', '2026-12-30']);
    await expect(timeline.locator('.agenda-status')).toHaveText(['Current affiliation', 'Presented']);
    expect(await timeline.locator('h3 a').evaluateAll(items => items.map(item => item.getAttribute('href')))).toEqual(['/nicholas-atptit/experience/#affiliations', '/nicholas-atptit/publications/fail-closed-event-registry/']);
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(contentWidth).toBeLessThanOrEqual(width + 1);
    const audit = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    findings.push({viewport: name, violations: audit.violations});
    await page.screenshot({path: resolve(process.env.SCREENSHOT_DIR || '.cache/screenshots', `${name}-research-overview.png`), fullPage: true, animations: 'disabled'});
  }
  writeFileSync(resolve(process.env.EVIDENCE_DIR || '.cache/evidence', 'focused-research-a11y.json'), JSON.stringify(findings, null, 2) + '\n');
  expect(findings.every(finding => finding.violations.length === 0)).toBe(true);
});
