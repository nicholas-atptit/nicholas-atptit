import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const base = '/nicholas-atptit/';
const catalog = JSON.parse(readFileSync('data/coursework.json', 'utf8')) as Record<string, string>;
const institutions = JSON.parse(readFileSync('data/education.json', 'utf8')) as {
  id: string;
  expectedGraduation: string;
  coursework: string[];
}[];
const education = {
  ptit: ['data-structures-algorithms', 'database-systems', 'object-oriented-programming', 'operating-systems', 'cloud-computing', 'probability-statistics'],
  neu: ['econometrics', 'statistical-analysis', 'microeconomics', 'macroeconomics', 'financial-management', 'financial-accounting'],
};
const vietnamese: Record<string, string> = {
  'data-structures-algorithms': 'Cấu trúc dữ liệu và giải thuật',
  'database-systems': 'Cơ sở dữ liệu',
  'object-oriented-programming': 'Lập trình hướng đối tượng',
  'operating-systems': 'Hệ điều hành',
  'cloud-computing': 'Điện toán đám mây',
  'probability-statistics': 'Xác suất và thống kê',
  econometrics: 'Kinh tế lượng',
  'statistical-analysis': 'Phân tích thống kê',
  macroeconomics: 'Kinh tế vĩ mô',
  'financial-management': 'Quản trị tài chính',
  microeconomics: 'Kinh tế vi mô',
  'financial-accounting': 'Kế toán tài chính',
};
const editions = [
  { locale: 'en', prefix: '', labels: catalog, dates: ['June 2029', 'September 2027'], heading: 'Relevant Coursework', faculty: 'Faculty of Telecommunications 1', specialization: 'Financial Technology and Digital Banking', readme: 'README.md', svg: 'academic-background.svg' },
  { locale: 'vi', prefix: 'vi/', labels: vietnamese, dates: ['tháng 6/2029', 'tháng 9/2027'], heading: 'Các học phần liên quan', faculty: 'Khoa Viễn thông 1', specialization: 'Công nghệ tài chính và Ngân hàng số', readme: 'README.vi.md', svg: 'academic-background-vi.svg' },
] as const;

test('canonical coursework is recognized, unique within each institution and independent of completion claims', () => {
  expect(institutions.map(({ id, coursework }) => [id, coursework])).toEqual(Object.entries(education));
  expect(institutions.map(({ expectedGraduation }) => expectedGraduation)).toEqual(['2029-06', '2027-09']);
  expect(Object.keys(catalog).sort()).toEqual(Object.keys(vietnamese).sort());
  const ptitOnly = ['database-systems', 'data-structures-algorithms'];
  const neuRecord = institutions.find(({ id }) => id === 'neu')!;
  const ptitRecord = institutions.find(({ id }) => id === 'ptit')!;
  for (const id of ptitOnly) {
    expect(neuRecord.coursework).not.toContain(id);
    expect(neuRecord.coursework).toHaveLength(6);
    expect(ptitRecord.coursework).toHaveLength(6);
    expect(ptitRecord.coursework).toContain(id);
    expect(catalog[id]).toBeTruthy(); // shared registry keeps the subjects for PTIT
  }
  for (const label of Object.values(catalog)) expect(label).toMatch(/^[\p{L} -]+$/u);
});

for (const edition of editions) {
  test(`${edition.locale} education is synchronized across primary pages, CVs and GitHub assets`, async ({ page }) => {
    for (const route of ['about/', 'experience/', 'cv/', 'engineering/cv/']) {
      await page.goto(`${base}${edition.prefix}${route}`);
      for (const [index, [institution, courses]] of Object.entries(education).entries()) {
        const record = page.locator(`[data-education="${institution}"]`);
        const expected = courses;
        const shown = record.locator('[data-course-id]');
        await expect(record.locator('[data-coursework-heading]')).toHaveText(edition.heading);
        await expect(shown).toHaveText(expected.map((id) => edition.labels[id]));
        expect(await shown.evaluateAll((items) => items.map((item) => item.getAttribute('data-course-id')))).toEqual(expected);
        await expect(record).toContainText(edition.dates[index]);
        if (route !== 'engineering/cv/') await expect(record).toContainText(index === 0 ? edition.faculty : edition.specialization);
      }
    }

    const readme = readFileSync(edition.readme, 'utf8');
    const svg = readFileSync(`assets/github/${edition.svg}`, 'utf8');
    const educationSection = readme.split(/\n## (?:Academic background|Học vấn)\n/u)[1]?.split(/\n## /u)[0];
    expect(educationSection?.split(`**${edition.heading}**`)).toHaveLength(3);
    expect(educationSection).toContain(edition.faculty);
    expect(educationSection).toContain(edition.specialization);
    expect(educationSection).toContain(`assets/github/${edition.svg}`);
    for (const [index, courses] of Object.values(education).entries()) {
      const names = courses.map((id) => edition.labels[id]);
      expect(educationSection).toContain(names.join(', '));
      expect(educationSection).toContain(edition.dates[index]);
      for (const name of names) expect(svg).toContain(`>${name}</text>`);
    }
    // Owner-confirmed: Database Systems and Data Structures and Algorithms are PTIT-only.
    const neuLine = educationSection!.split('\n').find((line) => line.startsWith(edition.labels.econometrics))!;
    for (const id of ['database-systems', 'data-structures-algorithms']) {
      expect(neuLine).not.toContain(edition.labels[id]);
      expect(svg.split(`>${edition.labels[id]}</text>`).length - 1).toBe(1);
    }
    expect(readme).toContain('[English](README.md) | [Tiếng Việt](README.vi.md)');
  });
}
