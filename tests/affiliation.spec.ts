import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const records = JSON.parse(readFileSync('data/affiliations.json', 'utf8')) as {
  id: string; title: string; organization: string; period: string; status: string;
}[];
const byId = Object.fromEntries(records.map((record) => [record.id, record]));

const editions = [
  { locale: 'en', base: '/nicholas-atptit/', readme: 'README.md',
    title: 'Research Lab Member', organization: 'Data Science Lab (DS Lab), PTIT', period: 'December 2026 – Present', timeline: 'December 2026' },
  { locale: 'vi', base: '/nicholas-atptit/vi/', readme: 'README.vi.md',
    title: 'Thành viên phòng nghiên cứu', organization: 'Phòng nghiên cứu Khoa học dữ liệu (DS Lab), PTIT', period: 'Tháng 12/2026 – Hiện tại', timeline: 'tháng 12/2026' },
] as const;

test('canonical affiliations add DS Lab without altering or conflating DATCOM and DAISY', () => {
  expect(records.map(({ id }) => id)).toEqual(['dslab', 'datcom', 'daisy']);
  expect(byId.dslab).toMatchObject({ title: 'Research Lab Member', organization: 'Data Science Lab (DS Lab), PTIT', period: 'December 2026 – Present', status: 'current' });
  expect(byId.datcom).toMatchObject({ period: 'September 2025 – Present', status: 'current' });
  expect(byId.daisy).toMatchObject({ organization: 'DAISY Lab, PTIT', period: '2025 – September 2026', status: 'former' });
  expect(byId.dslab.organization).not.toContain('DAISY');
});

for (const e of editions) {
  test(`${e.locale} DS Lab affiliation is synchronized across pages, CVs, timeline and README`, async ({ page }) => {
    for (const route of ['experience/', 'cv/', 'engineering/cv/']) {
      await page.goto(`${e.base}${route}`);
      const body = page.locator('main');
      await expect(body).toContainText(e.organization);
      await expect(body).toContainText(e.title);
      await expect(body).toContainText(e.period);
      // DS Lab is its own record; DAISY Lab keeps its former period.
      await expect(body).toContainText('DAISY Lab');
    }
    await page.goto(`${e.base}experience/`);
    const rows = page.locator('#affiliations .affiliation-row');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toContainText(e.organization);
    await expect(rows.nth(1)).toContainText('DATCOM Lab');
    await expect(rows.nth(2)).toContainText('DAISY Lab');

    await page.goto(e.base);
    await expect(page.locator('.hero-affiliation a[href$="experience/#affiliations"]')).toHaveText('DS Lab');

    await page.goto(`${e.base}research/`);
    await expect(page.locator('.recorded-timeline time').first()).toHaveText(e.timeline);
    await expect(page.locator('.recorded-timeline time').first()).toHaveAttribute('datetime', '2026-12');

    const readme = readFileSync(e.readme, 'utf8');
    expect(readme).toContain(e.organization);
    expect(readme).toContain(e.period);
    expect(readme).toContain('DAISY Lab, PTIT');
  });
}
