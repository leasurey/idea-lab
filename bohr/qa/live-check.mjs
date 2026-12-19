// Smoke-check the deployed GitHub Pages static frontend with a real browser.
import { chromium, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const URL = process.env.LIVE_URL || 'https://leasurey.github.io/idea-lab/';
const OUT = path.resolve('bohr/qa/final');
fs.mkdirSync(OUT, { recursive: true });
const edge = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: edge, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN', colorScheme: 'dark' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

try {
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60_000 });
  await expect(page).toHaveTitle(/脑洞研究所/);
  await expect(page.getByTestId('onboarding-name')).toBeVisible({ timeout: 15_000 });
  await page.getByTestId('onboarding-name').fill('线上访客');
  await page.getByTestId('onboarding-submit').click();
  await page.getByTestId('onboarding-lobby').click();
  await expect(page.getByTestId('lobby-story-cta')).toBeVisible();
  for (const lab of ['math', 'data', 'network', 'cognition', 'reality', 'workshop']) {
    await expect(page.locator(`a[href="#/lab/${lab}"]`).first()).toBeVisible();
  }

  // Static deployment: no sharing API => the gallery must say offline (honest capability).
  await page.evaluate(() => { window.location.hash = '#/gallery'; });
  await expect(page.getByTestId('gallery-status')).toHaveAttribute('data-online', 'false', { timeout: 10_000 });
  const curated = page.getByTestId('gallery-item-curated:curated-predator');
  await expect(curated).toBeVisible();
  await expect(page.getByTestId('run-curated:curated-predator')).toBeVisible();
  await page.getByTestId('run-curated:curated-predator').click();
  await expect(page).toHaveURL(/#\/play\?d=/);
  await page.getByTestId('play-runner-run').click();
  await page.waitForTimeout(800);
  await expect(page.getByTestId('play-runner-pause')).toBeVisible();
  await page.getByTestId('play-runner-pause').click();

  // Publish from the workshop on a static host: must fall back to an offline link payload.
  await page.evaluate(() => { window.location.hash = '#/lab/workshop'; });
  await expect(page.getByTestId('template-predator')).toBeVisible();
  await page.getByTestId('template-predator').click();
  await expect(page.getByTestId('editor-title')).toBeVisible();
  await page.getByTestId('editor-title').fill('线上静态烟测：会循环的生态');
  await page.getByTestId('editor-publish').click();
  await expect(page.getByTestId('share-modal')).toBeVisible();
  const shareUrl = await page.getByTestId('share-url').inputValue();
  if (!shareUrl.startsWith(URL) || !shareUrl.includes('#/play?d=')) {
    throw new Error(`Unexpected offline share URL on static host: ${shareUrl}`);
  }
  await page.getByTestId('share-modal').getByRole('button', { name: '关闭', exact: true }).last().click();

  // The generated offline link must open and decode on the public site.
  await page.goto(shareUrl, { waitUntil: 'networkidle' });
  await expect(page.getByText('线上静态烟测：会循环的生态').first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('play-runner-run')).toBeVisible();
  await page.getByTestId('play-runner-run').click();
  await page.waitForTimeout(800);
  await expect(page.getByTestId('play-runner-pause')).toBeVisible();
  await page.screenshot({ path: path.join(OUT, 'live-pages.png') });
  await page.getByTestId('play-runner-pause').click();

  console.log(JSON.stringify({ ok: true, url: URL, galleryOnline: false, curatedPlay: true, offlineShareUrlLength: shareUrl.length, errors }, null, 2));
} catch (error) {
  console.error('LIVE CHECK FAILED:', error?.message || error);
  console.error('errors:', JSON.stringify(errors, null, 2));
  await page.screenshot({ path: path.join(OUT, 'live-pages-failure.png') }).catch(() => {});
  process.exitCode = 1;
} finally {
  await ctx.close();
  await browser.close();
}
