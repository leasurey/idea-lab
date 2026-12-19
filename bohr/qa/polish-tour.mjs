import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('bohr/qa/polish');
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.QA_BASE || 'http://127.0.0.1:8788/';
const edge = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: edge, headless: true });
const errors = [];
const overflow = [];

async function newPage(viewport, colorScheme) {
  const mobile = viewport.width < 600;
  const ctx = await browser.newContext({ viewport, colorScheme, locale: 'zh-CN', hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console(${page.url()}): ${m.text()}`); });
  return { ctx, page };
}

async function fresh(page) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByTestId('onboarding-name').waitFor();
}

async function onboard(page, name) {
  await page.getByTestId('onboarding-name').fill(name);
  await page.getByTestId('onboarding-submit').click();
  await page.getByTestId('onboarding-lobby').click();
  await page.waitForTimeout(950);
}

async function go(page, hash, wait = 950) {
  await page.evaluate((h) => { window.location.hash = `#${h}`; }, hash);
  await page.waitForTimeout(wait);
}

async function shot(page, name, full = false) {
  await page.screenshot({ path: path.join(OUT, name), fullPage: full });
  console.log('shot', name);
}

async function checkOverflow(page, label) {
  const info = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  if (info.sw > info.iw + 2) overflow.push(`${label}: ${info.sw} > ${info.iw}`);
}

async function walkTo(page, target, tolerance = 0.14) {
  for (let i = 0; i < 200; i++) {
    const pos = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="reality-state"]');
      return { x: Number(el?.dataset.x), y: Number(el?.dataset.y) };
    });
    const dx = target.x - pos.x;
    const dy = target.y - pos.y;
    if (Math.abs(dx) <= tolerance && Math.abs(dy) <= tolerance) return;
    const horizontal = Math.abs(dx) > Math.abs(dy);
    const key = horizontal ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : dy > 0 ? 'ArrowDown' : 'ArrowUp';
    const dist = horizontal ? Math.abs(dx) : Math.abs(dy);
    const ms = Math.max(35, Math.min(420, Math.round((dist / 4.4) * 1000)));
    await page.keyboard.down(key);
    await page.waitForTimeout(ms);
    await page.keyboard.up(key);
    await page.waitForTimeout(105);
    const after = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="reality-state"]');
      return { x: Number(el?.dataset.x), y: Number(el?.dataset.y) };
    });
    if (Math.hypot(after.x - pos.x, after.y - pos.y) < 0.02) {
      const perpKey = horizontal ? (dy > 0 ? 'ArrowDown' : 'ArrowUp') : dx > 0 ? 'ArrowRight' : 'ArrowLeft';
      await page.keyboard.down(perpKey);
      await page.waitForTimeout(95);
      await page.keyboard.up(perpKey);
      await page.waitForTimeout(105);
    }
  }
  throw new Error(`walkTo failed at ${JSON.stringify(target)}`);
}

/* --------------------------- Desktop dark, full tour --------------------------- */
{
  const { ctx, page } = await newPage({ width: 1440, height: 1000 }, 'dark');
  await fresh(page);
  await shot(page, 'onboarding-dark.png');
  await page.getByTestId('onboarding-name').fill('林小满');
  await page.getByTestId('onboarding-submit').click();
  await page.waitForTimeout(350);
  await shot(page, 'onboarding-done-dark.png');
  await page.getByTestId('onboarding-lobby').click();
  await page.waitForTimeout(950);
  await checkOverflow(page, 'desktop lobby');
  await shot(page, 'lobby-dark-guide.png', true);

  await page.getByTestId('guide-buddy').click();
  await page.waitForTimeout(260);
  await shot(page, 'guide-panel.png');
  await page.getByTestId('guide-close').click();

  // Trigger the dive transition and capture it mid-flight.
  await page.evaluate(() => { window.location.hash = '#/lab/math?tab=chaos'; });
  await page.getByTestId('scene-fx').waitFor({ timeout: 3000 }).catch(() => {});
  await shot(page, 'scene-transition-dive.png');
  await page.waitForTimeout(1000);
  await checkOverflow(page, 'desktop math chaos');
  await shot(page, 'math-chaos-plain.png');

  await go(page, '/lab/data?tab=structure');
  for (const token of ['ascii4', 'u8', 'u8']) {
    await page.getByTestId('struct-type-select').selectOption(token);
    await page.getByTestId('struct-add').click();
    await page.waitForTimeout(120);
  }
  await checkOverflow(page, 'desktop data structure');
  await shot(page, 'data-tape-partial.png');
  // Continue with the exact passing sequence.
  await page.getByRole('button', { name: /清空重来/ }).click();
  for (const token of ['ascii4', 'u8', 'u8', 'u16', 'u32', 'i16', 'checksum16']) {
    await page.getByTestId('struct-type-select').selectOption(token);
    await page.getByTestId('struct-add').click();
  }
  await page.waitForTimeout(320);
  await shot(page, 'data-tape-solved.png', true);

  await go(page, '/lab/reality');
  await checkOverflow(page, 'desktop reality');
  await shot(page, 'reality-alpha-guide.png');
  await walkTo(page, { x: 4.5, y: 3.5 });
  await walkTo(page, { x: 15.1, y: 3.5 });
  await walkTo(page, { x: 15.3, y: 2.35 });
  await page.getByTestId('reality-interact').click();
  await page.getByTestId('light-puzzle').waitFor();
  await page.waitForTimeout(350);
  await shot(page, 'light-puzzle-start.png');
  for (const id of ['A', 'B', 'C']) {
    await page.getByTestId(`light-mirror-${id}`).click();
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(350);
  await shot(page, 'light-puzzle-solved.png');
  await page.getByTestId('light-claim').click();
  await page.waitForTimeout(300);
  await shot(page, 'clue1-dialog.png');
  await page.getByTestId('reality-dialog-close').click();
  await page.waitForTimeout(300);
  await page.getByTestId('reality-switch-beta').click();
  await page.getByTestId('reality-shift-fx').waitFor({ timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(140);
  await shot(page, 'reality-shift.png');
  await page.waitForTimeout(900);

  await go(page, '/story');
  await page.waitForTimeout(200);
  await checkOverflow(page, 'desktop story');
  await shot(page, 'story-dialogue.png');
  await ctx.close();
}

/* ------------------------------ Desktop light ------------------------------ */
{
  const { ctx, page } = await newPage({ width: 1440, height: 1000 }, 'light');
  await fresh(page);
  await onboard(page, '白天研究员');
  await shot(page, 'lobby-light-guide.png', true);
  await page.getByTestId('guide-buddy').click();
  await page.waitForTimeout(240);
  await shot(page, 'guide-panel-light.png');
  await ctx.close();
}

/* --------------------------------- Mobile ---------------------------------- */
{
  const { ctx, page } = await newPage({ width: 390, height: 844 }, 'dark');
  await fresh(page);
  await shot(page, 'mobile-onboarding.png');
  await onboard(page, '手机研究员');
  await checkOverflow(page, 'mobile lobby');
  await shot(page, 'mobile-lobby-guide.png', true);
  await page.getByTestId('guide-buddy').click();
  await page.waitForTimeout(260);
  await checkOverflow(page, 'mobile guide panel');
  await shot(page, 'mobile-guide-panel.png');
  await page.getByTestId('guide-close').click();
  await go(page, '/lab/data?tab=structure');
  await checkOverflow(page, 'mobile data structure');
  await shot(page, 'mobile-data-structure.png', true);
  await ctx.close();
}

console.log('OVERFLOW', JSON.stringify(overflow, null, 2));
console.log('ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
