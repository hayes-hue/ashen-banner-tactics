// Take the four entry screenshots from the game's own staged scenes
// (?shot=battle|combat|keep|victory&seed=1), each a real, reproducible
// game state. Needs Playwright (`npm i -D playwright`) and the local
// server:  node serve.ts &  node shoot.mjs
// Shots land in screenshots/ at 1280x720, JPEG, each well under 256 KiB.

import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';

const base = process.env.GAME_URL ?? 'http://localhost:8080';
const shots = JSON.parse(readFileSync(new URL('./shots.json', import.meta.url), 'utf8'));
mkdirSync(new URL('./screenshots', import.meta.url), { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (err) => errors.push(String(err)));
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });

for (const shot of shots) {
  await page.goto(`${base}/${shot.query}`, { waitUntil: 'load' });
  await page.waitForTimeout(900); // let banners, rings and rivers settle
  await page.screenshot({
    path: new URL(`./screenshots/${shot.name}`, import.meta.url).pathname,
    type: 'jpeg',
    quality: 86,
  });
  console.log(`shot ${shot.name} (${shot.query})`);
}
await browser.close();
if (errors.length) {
  console.error('page errors:', errors);
  process.exitCode = 1;
} else {
  console.log('no page errors');
}
