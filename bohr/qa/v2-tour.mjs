import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('bohr/qa/v2');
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
  // Every caller gets a brand-new browser context, so localStorage is already empty.
  // Avoid clear()+reload(): pagehide flushes the old in-memory save back over the clear.
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByTestId('onboarding-name').waitFor();
}

async function onboard(page, name) {
  await page.getByTestId('onboarding-name').fill(name);
  await page.getByTestId('onboarding-submit').click();
  await page.waitForTimeout(300);
}

async function shot(page, name, full = false) {
  await page.screenshot({ path: path.join(OUT, name), fullPage: full });
  console.log('shot', name);
}

async function checkOverflow(page, label) {
  const info = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  if (info.sw > info.iw + 2) overflow.push(`${label}: ${info.sw} > ${info.iw}`);
}

async function go(page, hash, wait = 1100) {
  await page.evaluate((h) => { window.location.hash = `#${h}`; }, hash);
  await page.waitForTimeout(wait);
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

/* --------------------------- Desktop dark --------------------------- */
{
  const { ctx, page } = await newPage({ width: 1440, height: 1000 }, 'dark');
  await fresh(page);
  await page.waitForTimeout(500);
  await shot(page, '01-onboarding-dark.png');
  await onboard(page, '林小满');
  await shot(page, '02-onboarding-granted.png');
  await page.getByTestId('onboarding-lobby').click();
  await page.waitForTimeout(1300);
  await checkOverflow(page, 'desktop lobby');
  await shot(page, '03-lobby-dark.png');
  await shot(page, '04-lobby-dark-full.png', true);

  // Link click -> view transition (mid + settled)
  const link = page.locator('a[href="#/lab/math"]').first();
  await link.click({ noWaitAfter: true });
  await page.waitForTimeout(220);
  await shot(page, '05-gate-transition-mid.png');
  await page.waitForTimeout(1000);
  await checkOverflow(page, 'desktop math');
  await shot(page, '06-math-v2.png');

  await go(page, '/story');
  await page.getByTestId('dialogue-stage').waitFor();
  await page.waitForTimeout(450);
  await shot(page, '07-story-opening.png');
  await page.waitForTimeout(2300);
  await shot(page, '08-story-cinema.png');
  await page.getByTestId('dialogue-next').click();
  await page.waitForTimeout(900);
  await page.getByTestId('dialogue-history-toggle').click();
  await page.waitForTimeout(350);
  await shot(page, '09-story-history.png');
  await page.getByTestId('dialogue-history-toggle').click();
  await page.getByTestId('dialogue-skip').click();
  await page.waitForTimeout(700);
  await shot(page, '10-story-panel.png');

  // Act 5 chooser and ending in a fresh context whose storageState already holds the patched save.
  const savedRaw = await page.evaluate(() => localStorage.getItem('idea-lab-save-v1'));
  const savedState = await ctx.storageState();
  await ctx.close();
  const patched = JSON.parse(savedRaw);
  patched.progress.act = 5;
  patched.progress.introSeen = 5;
  patched.progress.ending = null;
  patched.progress.endings = [];
  patched.progress.flags = { ...patched.progress.flags, 'story.act.5': true };
  const act5Origin = savedState.origins.find((o) => o.origin.includes('8788'));
  act5Origin.localStorage = act5Origin.localStorage.filter((e) => e.name !== 'idea-lab-save-v1');
  act5Origin.localStorage.push({ name: 'idea-lab-save-v1', value: JSON.stringify(patched) });
  const ctx5 = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: 'dark', locale: 'zh-CN', storageState: savedState });
  const p5 = await ctx5.newPage();
  p5.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  p5.on('console', (m) => { if (m.type() === 'error') errors.push(`console(${p5.url()}): ${m.text()}`); });
  await p5.goto(`${BASE}#/story`, { waitUntil: 'networkidle' });
  await p5.waitForTimeout(1000);
  await shot(p5, '11-story-ending-chooser.png', true);
  await p5.getByTestId('choose-ending-blank').click();
  await p5.waitForTimeout(250);
  await p5.getByRole('button', { name: '确认这个选择' }).click();
  await p5.waitForTimeout(350);
  // Hold the archived-ending takeover at its brightest frame so the still catches the takeover.
  await p5.evaluate(() => {
    document.querySelectorAll('.ending-burst').forEach((el) => {
      el.getAnimations().forEach((a) => { a.currentTime = 650; a.pause(); });
    });
  });
  await p5.screenshot({ path: path.join(OUT, '11a-ending-burst.png') });
  await p5.waitForTimeout(1800);
  await p5.screenshot({ path: path.join(OUT, '11b-ending-result.png') });
  await ctx5.close();

  const { ctx: ctxR, page: pR } = await newPage({ width: 1440, height: 1000 }, 'dark');
  await fresh(pR);
  await onboard(pR, '深空观测员');
  await pR.getByTestId('onboarding-lobby').click();
  await pR.waitForTimeout(700);
  await go(pR, '/lab/reality');
  await pR.waitForTimeout(900);
  await shot(pR, '12-reality-alpha.png');
  await pR.keyboard.press('2');
  await pR.waitForTimeout(550);
  await pR.keyboard.press('3');
  await pR.waitForTimeout(1100);
  await walkTo(pR, { x: 10.35, y: 8.5 });
  await walkTo(pR, { x: 10.35, y: 9.5 });
  await walkTo(pR, { x: 11.5, y: 9.5 });
  await pR.waitForTimeout(250);
  await shot(pR, '13-reality-phase-gate.png');
  await pR.locator('.reality-canvas-box').screenshot({ path: path.join(OUT, '13b-reality-gate-crop.png') });
  await pR.keyboard.press('Shift');
  await pR.waitForTimeout(230);
  await shot(pR, '14-reality-rift-mid.png');
  await pR.locator('.reality-canvas-box').screenshot({ path: path.join(OUT, '14b-reality-rift-crop.png') });
  await pR.waitForTimeout(1000);
  await shot(pR, '15-reality-after-rift.png');
  await walkTo(pR, { x: 12.5, y: 9.5 });
  await walkTo(pR, { x: 12.5, y: 8.5 });
  await pR.waitForTimeout(250);
  await shot(pR, '16-reality-beta-upper.png');
  await ctxR.close();
}

/* ------------------------------ Desktop light ------------------------------ */
{
  const { ctx, page } = await newPage({ width: 1440, height: 1000 }, 'light');
  await fresh(page);
  await page.waitForTimeout(450);
  await shot(page, '20-onboarding-light.png');
  await onboard(page, '白天研究员');
  await page.getByTestId('onboarding-lobby').click();
  await page.waitForTimeout(1300);
  await checkOverflow(page, 'light lobby');
  await shot(page, '21-lobby-light.png');
  await shot(page, '22-lobby-light-full.png', true);
  await go(page, '/story');
  await page.getByTestId('dialogue-stage').waitFor();
  await page.waitForTimeout(2700);
  await shot(page, '23-story-cinema-light.png');
  await ctx.close();
}

/* --------------------------------- Mobile ---------------------------------- */
{
  const { ctx, page } = await newPage({ width: 390, height: 844 }, 'dark');
  await fresh(page);
  await page.waitForTimeout(450);
  await shot(page, '30-mobile-onboarding.png');
  await onboard(page, '手机研究员');
  await shot(page, '31-mobile-granted.png');
  await page.getByTestId('onboarding-lobby').click();
  await page.waitForTimeout(1300);
  await checkOverflow(page, 'mobile lobby');
  await shot(page, '32-mobile-lobby.png');
  await shot(page, '33-mobile-lobby-full.png', true);
  await go(page, '/story');
  await page.getByTestId('dialogue-stage').waitFor();
  await page.waitForTimeout(2700);
  await checkOverflow(page, 'mobile story cinema');
  await shot(page, '34-mobile-cinema.png');
  await page.getByTestId('dialogue-skip').click();
  await page.waitForTimeout(600);
  await go(page, '/lab/reality');
  await page.waitForTimeout(900);
  await checkOverflow(page, 'mobile reality');
  await shot(page, '35-mobile-reality.png');
  await page.keyboard.press('3');
  await page.waitForTimeout(1100);
  await shot(page, '36-mobile-reality-gamma.png');
  await ctx.close();
}

console.log('OVERFLOW', JSON.stringify(overflow, null, 2));
console.log('ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
