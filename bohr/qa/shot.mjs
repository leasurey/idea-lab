import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('bohr/qa');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: 'dark', locale: 'zh-CN' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
const shot = async (name) => page.screenshot({ path: path.join(OUT, name), fullPage: false });

await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(900);
await shot('01-onboarding.png');
await page.getByTestId('onboarding-name').fill('林小满');
await page.getByTestId('onboarding-submit').click();
await page.waitForTimeout(500);
await shot('02-onboarding-done.png');
await page.getByTestId('onboarding-lobby').click();
await page.waitForTimeout(800);
await shot('03-lobby.png');
console.log('errors:', errors);
await browser.close();
