import {test, expect} from '@playwright/test';

test('research, library and mobile controls operate using the keyboard', async ({page, context, browserName}) => {
  // Only Chromium accepts clipboard permissions.
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/nicholas-atptit/research/tracks/');
  await page.locator('#theme-toggle').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const matrix = page.locator('[data-alignment]');
  await matrix.locator('[data-track="D"]').focus();
  await page.keyboard.press('Enter');
  await expect(matrix.locator('[data-track="D"]')).toHaveAttribute('aria-pressed', 'true');
  await matrix.locator('[data-pillar="P1"]').focus();
  await page.keyboard.press('Space');
  await expect(matrix.locator('[data-pillar="P1"]')).toHaveAttribute('aria-pressed', 'true');
  await matrix.locator('[data-reset]').focus();
  await page.keyboard.press('Enter');
  await expect(matrix.locator('[aria-pressed="true"]')).toHaveCount(0);

  await page.goto('/nicholas-atptit/publications/');
  await page.locator('#publication-search').focus();
  await page.keyboard.type('Missing Disclosures');
  await expect(page.locator('[data-publication]:visible')).toHaveCount(1);
  await page.locator('#clear-filters').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-publication]:visible')).toHaveCount(5);
  await page.locator('select[name="year"]').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.locator('select[name="year"]')).toHaveValue('2026');
  const paper = page.locator('#paper-01');
  await paper.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(paper.locator('details')).toHaveAttribute('open', '');
  await paper.locator('.copy-reference').focus();
  await page.keyboard.press('Enter');
  await expect(paper.locator('.copy-status')).toContainText(/copied/i);

  await page.setViewportSize({width: 390, height: 844});
  await page.locator('#menu-toggle').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#menu-toggle')).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu-toggle')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#menu-toggle')).toBeFocused();
});
