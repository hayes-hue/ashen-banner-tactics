import { chromium } from 'playwright';
const browser = await chromium.launch();
for (const seed of [1,2,3,4,5]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`http://localhost:8123/?auto=1&fast=1&seed=${seed}`, { waitUntil: 'load' });
  let result = null;
  for (let i = 0; i < 120; i++) {
    await page.waitForTimeout(500);
    result = await page.evaluate(() => window.__result || null);
    if (result) break;
  }
  const state = await page.evaluate(() => {
    const G = window.__G;
    return { screen: G.screen, chapter: G.chapterIdx, round: G.round, totalRounds: G.totalRounds,
      company: G.company.map(u => `${u.name}:${u.alive ? u.hp : 'dead'}:Lv${u.level}`),
      enemiesAlive: G.units.filter(u=>u.alive&&u.side==='enemy').length };
  });
  console.log('seed', seed, 'result', result, JSON.stringify(state), 'errors', errors);
  await page.close();
}
await browser.close();
