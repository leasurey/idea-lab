import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('bohr/qa/final');
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.QA_BASE || 'http://127.0.0.1:8788/';
const edge = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: edge, headless: true });
const allErrors = [];

async function newPage(viewport, colorScheme) {
  const ctx = await browser.newContext({ viewport, colorScheme, locale: 'zh-CN', hasTouch: viewport.width < 600, isMobile: viewport.width < 600 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => allErrors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') allErrors.push(`console(${page.url()}): ${m.text()}`); });
  return { ctx, page };
}

async function onboard(page, name, theme = null) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByTestId('onboarding-name').fill(name);
  if (theme) await page.getByRole('radio', { name: theme }).click();
  await page.getByTestId('onboarding-submit').click();
  await page.getByTestId('onboarding-lobby').click();
  await page.waitForTimeout(500);
}

async function go(page, hash) {
  await page.evaluate((h) => { window.location.hash = `#${h}`; }, hash);
  await page.waitForTimeout(1000);
}

async function shot(page, name, full = false) {
  await page.screenshot({ path: path.join(OUT, name), fullPage: full });
  console.log('shot', name);
}

/* ------------------------------- Desktop dark ------------------------------- */
{
  const { ctx, page } = await newPage({ width: 1440, height: 1000 }, 'dark');
  await onboard(page, '林小满');
  await shot(page, 'lobby-dark.png');

  await go(page, '/story');
  await page.getByTestId('dialogue-skip').click();
  await page.waitForTimeout(400);
  await shot(page, 'story-objectives.png', true);

  await go(page, '/lab/math');
  await shot(page, 'math-function.png');
  await page.getByRole('tab', { name: 'Logistic 混沌' }).click();
  await page.waitForTimeout(500);
  await shot(page, 'math-chaos.png');
  await page.getByRole('tab', { name: '数列' }).click();
  await page.waitForTimeout(400);
  await shot(page, 'math-sequence.png');

  await go(page, '/lab/data');
  await page.getByRole('tab', { name: '结构还原' }).click();
  await page.waitForTimeout(350);
  await shot(page, 'data-structure.png');

  await go(page, '/lab/network');
  await page.getByRole('tab', { name: '故障排查' }).click();
  await page.waitForTimeout(350);
  await shot(page, 'network-missions.png');

  await go(page, '/lab/reality');
  await shot(page, 'reality-alpha.png');

  await go(page, '/lab/workshop');
  await page.getByTestId('template-predator').click();
  await page.waitForTimeout(500);
  await shot(page, 'workshop-editor.png');
  await page.getByTestId('workshop-runner-run').click();
  await page.waitForTimeout(1100);
  await shot(page, 'workshop-running.png');

  await go(page, '/gallery');
  await shot(page, 'gallery-dark.png');
  await page.getByTestId('run-curated:curated-smoother').click();
  await page.waitForTimeout(700);
  await page.getByTestId('play-runner-run').click();
  await page.waitForTimeout(900);
  await shot(page, 'play-running.png');

  await go(page, '/profile');
  await shot(page, 'profile-dark.png', true);
  await ctx.close();
}

/* ------------------------------- Desktop light ------------------------------ */
{
  const { ctx, page } = await newPage({ width: 1440, height: 1000 }, 'light');
  await onboard(page, '林澄', '浅色');
  await shot(page, 'lobby-light.png');
  await go(page, '/lab/math');
  await shot(page, 'math-light.png');
  await go(page, '/lab/reality');
  await shot(page, 'reality-light.png');
  await go(page, '/lab/workshop');
  await page.getByTestId('template-threshold').click();
  await page.waitForTimeout(500);
  await shot(page, 'workshop-light.png');
  await go(page, '/gallery');
  await shot(page, 'gallery-light.png');
  await ctx.close();
}

/* ---------------------------------- Mobile ---------------------------------- */
{
  const { ctx, page } = await newPage({ width: 390, height: 844 }, 'dark');
  await onboard(page, '林溪');
  await shot(page, 'mobile-lobby.png');
  await go(page, '/story');
  await shot(page, 'mobile-story.png');
  await go(page, '/lab/reality');
  await shot(page, 'mobile-reality.png');
  const box = await page.getByTestId('dpad-up').boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1250);
    await page.mouse.up();
    await page.waitForTimeout(450);
  }
  await shot(page, 'mobile-reality-moving.png');
  await go(page, '/lab/workshop');
  await shot(page, 'mobile-workshop.png');
  await page.getByTestId('template-predator').click();
  await page.waitForTimeout(600);
  await shot(page, 'mobile-workshop-editor.png');
  await go(page, '/gallery');
  await shot(page, 'mobile-gallery.png');
  await go(page, '/profile');
  await shot(page, 'mobile-profile.png');
  await ctx.close();
}

console.log('ERRORS', JSON.stringify(allErrors, null, 2));
await browser.close();
