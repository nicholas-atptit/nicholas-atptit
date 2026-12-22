import { test, expect } from '@playwright/test';

const RIVF = [
  { id: 'paper-04', title: 'Cross-Sectional Excess-Return Predictability in ASEAN Equity Markets' },
  { id: 'paper-02', title: 'Do Current-Constituent Universes Distort Equity Forecasting Evidence?' },
];

const LOCALES = [
  { base: '/nicholas-atptit/', status: 'Presented · December 18–20, 2026 · VinUniversity, Hanoi, Vietnam · Included in Tentative Proceedings' },
  { base: '/nicholas-atptit/vi/', status: 'Đã trình bày tại hội nghị · 18–20/12/2026 · Đại học VinUni, Hà Nội, Việt Nam · Có trong kỷ yếu sơ bộ' },
];

for (const { base, status } of LOCALES) {
  test(`RIVF 2026 records show presented status and tentative proceedings (${base})`, async ({ page }) => {
    await page.goto(`${base}publications/`);
    for (const { id, title } of RIVF) {
      const card = page.locator(`#${id}`);
      await expect(card).toContainText(title);
      await expect(card.locator('.pub-meta')).toContainText(status);
      // Acceptance history is preserved and no unsupported publication claim appears.
      await expect(card).not.toContainText(/Published in IEEE Xplore|Scopus|Scheduled|Đã lên lịch/);
      await expect(card.locator('a[href^="https://doi.org/"]')).toHaveCount(0);
    }
    // Both RIVF records are individually presented; the unrelated DEFI paper remains scheduled.
    await expect(page.locator('#paper-05 .pub-meta')).toContainText(base.endsWith('/vi/') ? 'Đã lên lịch trình bày' : 'Presentation scheduled');
  });
}
