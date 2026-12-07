import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const base='/nicholas-atptit/';
const output='.cache/screenshots/v44';mkdirSync(output,{recursive:true});
const routes=['engineering/','engineering/lineage/','engineering/cv/','projects/vsef/','projects/hackaithon-diagnostics/','projects/icue/','projects/vietnam-stock-qml/','projects/nexar-auto-pricer/','projects/point-in-time-financial-benchmark/','research/statement/'];
for(const [width,height] of [[1920,1080],[1440,900],[1024,768],[768,1024],[390,844],[360,800]]){
  test(`V4.4 routes and visuals at ${width} x ${height}`,async({page})=>{
    test.setTimeout(120_000);await page.setViewportSize({width,height});await page.emulateMedia({reducedMotion:'reduce'});
    const errors:string[]=[];page.on('pageerror',(e)=>errors.push(e.message));page.on('requestfailed',(r)=>errors.push(r.url()));
    for(const route of routes){
      const response=await page.goto(base+route);expect(response?.status()).toBe(200);await page.evaluate(()=>document.fonts.ready);
      await expect(page.locator('main h1')).toHaveCount(1);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),`${route} overflow`).toBe(false);
      const bad=await page.locator('img').evaluateAll((imgs)=>(imgs as HTMLImageElement[]).filter((i)=>!i.complete||!i.naturalWidth).map((i)=>i.src));expect(bad).toEqual([]);
      await page.screenshot({path:`${output}/${route.replaceAll('/','-')}${width}.png`,fullPage:true,animations:'disabled'});
    }
    expect(errors).toEqual([]);
  });
}
test('capability filtering preserves evidence links and proposal classification',async({page})=>{
  await page.goto(base+'engineering/');await expect(page.locator('[data-capability]:visible')).toHaveCount(7);
  await page.selectOption('[data-capability-filter]','distributed');await expect(page.locator('[data-capability]:visible')).toHaveCount(1);
  await expect(page.locator('[data-capability="distributed"]')).toContainText('Proposed scope');
  await expect(page.locator('[data-capability="distributed"] a[href$="/projects/vnfinlake/"]')).toBeVisible();
  await page.selectOption('[data-capability-filter]','');await expect(page.locator('[data-capability]:visible')).toHaveCount(7);
});
test('public report download matches the privacy-reviewed PDF bytes',async({page,request})=>{
  const v=JSON.parse(readFileSync(new URL('../data/projects/vnfinlake.json',import.meta.url),'utf8'));
  await page.goto(base+'projects/vnfinlake/');await expect(page.locator('#documentation')).toContainText('Condensed edition');
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('link',{name:'Download Public Report PDF'}).click()]);
  expect(download.suggestedFilename()).toBe('VNFinLake-V5.0-Public-Technical-Report.pdf');
  const response=await request.get(base+v.technicalReport.path);expect(response.status()).toBe(200);
  const bytes=await response.body();expect(bytes.subarray(0,5).toString()).toBe('%PDF-');expect(createHash('sha256').update(bytes).digest('hex')).toBe(v.technicalReport.sha256);
});
test('new engineering pages satisfy light and dark accessibility checks',async({page})=>{
  test.setTimeout(120_000);await page.emulateMedia({reducedMotion:'reduce'});
  for(const route of routes){await page.goto(base+route);for(const theme of ['light','dark']){
    await page.evaluate((t)=>document.documentElement.dataset.theme=t,theme);
    const scan=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(scan.violations,route+' '+theme).toEqual([]);
  }}
});
