import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('bohr/qa/tour');
fs.mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:5173/';
const browser = await chromium.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: 'dark', locale: 'zh-CN' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
const shot = async (name, full = false) => { await page.waitForTimeout(450); await page.screenshot({ path: path.join(OUT, name), fullPage: full }); console.log('shot', name, 'url', page.url()); };

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.getByTestId('onboarding-name').fill('林小满');
await page.getByTestId('onboarding-submit').click();
await page.getByTestId('onboarding-lobby').click();
await page.waitForTimeout(600);
await shot('lobby-dark-full.png', true);

const routes = [
  ['math', 'lab/math'],
  ['data', 'lab/data'],
  ['network', 'lab/network'],
  ['cognition', 'lab/cognition'],
  ['reality', 'lab/reality'],
  ['workshop', 'lab/workshop'],
  ['profile', 'profile'],
  ['gallery', 'gallery'],
  ['play-curated', 'play?d=' + encodeURIComponent(await page.evaluate(() => ''))],
  ['admin', 'admin'],
];

for (const [name, route] of routes) {
  if (name === 'play-curated') continue;
  await page.goto(BASE + '#/' + route, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await shot(`${name}-desktop.png`, name === 'math' || name === 'workshop');
}

// story flow
await page.goto(BASE + '#/story', { waitUntil: 'networkidle' });
await page.waitForTimeout(700);
await shot('story-intro.png');
await page.getByTestId('dialogue-skip').click();
await page.waitForTimeout(500);
await shot('story-objectives.png', true);

// curated gallery -> play page
await page.goto(BASE + '#/gallery', { waitUntil: 'networkidle' });
await page.waitForTimeout(700);
await page.getByTestId('run-curated:curated-predator').click();
await page.waitForTimeout(900);
await shot('play-curated.png', true);
// run the experiment
await page.getByTestId('play-runner-run').click();
await page.waitForTimeout(1100);
await page.screenshot({ path: path.join(OUT, 'play-curated-running.png') });
await page.getByTestId('play-runner-pause').click().catch(() => {});

// workshop: use template and run preview
await page.goto(BASE + '#/lab/workshop', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await page.getByTestId('template-predator').click();
await page.waitForTimeout(600);
await shot('workshop-editor.png', true);
await page.getByTestId('workshop-runner-run').click();
await page.waitForTimeout(900);
await shot('workshop-running.png');

console.log('ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
