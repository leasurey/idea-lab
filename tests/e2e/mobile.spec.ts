import { test, expect } from '@playwright/test';
import { go, holdDpad, onboard } from './helpers';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

async function horizontalOverflow(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth);
}

test('mobile: onboarding, bottom navigation, touch D-pad reality movement, and no horizontal overflow', async ({ page }) => {
  test.setTimeout(150_000);
  await onboard(page, '移动端测试员');

  const mobileNav = page.getByRole('navigation', { name: '移动端导航' });
  await expect(mobileNav).toBeVisible();
  for (const label of ['大厅', '主线', '工坊', '广场', '档案']) {
    await expect(mobileNav.getByRole('link', { name: label })).toBeVisible();
  }
  // The desktop sidebar must not consume space on a phone viewport.
  await expect(page.locator('.sidebar')).toBeHidden();

  // Navigate like a user: bottom nav to story.
  await mobileNav.getByRole('link', { name: '主线' }).click();
  await expect(page.getByTestId('dialogue-skip')).toBeVisible();
  await page.getByTestId('dialogue-skip').click();
  await expect(page.locator('body')).toContainText('研究任务');
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(2);

  const routes: [string, string][] = [
    ['/', 'lobby-story-cta'],
    ['/lab/math', 'math-expression'],
    ['/lab/data', 'archive-answer'],
    ['/lab/network', 'net-send'],
    ['/lab/cognition', 'cog-submit'],
    ['/lab/workshop', 'template-predator'],
    ['/gallery', 'gallery-search'],
    ['/profile', 'profile-name'],
  ];
  for (const [path, testId] of routes) {
    await go(page, path);
    await expect(page.getByTestId(testId).first()).toBeVisible();
    await page.waitForTimeout(150);
    expect(await horizontalOverflow(page), `horizontal overflow on ${path}`).toBeLessThanOrEqual(2);
  }

  // Reality lab on touch: D-pad hold moves the avatar from the lobby into the archive.
  await go(page, '/lab/reality');
  const canvas = page.getByTestId('reality-canvas');
  await expect(canvas).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(2);
  const state = page.getByTestId('reality-state');
  await expect(state).toHaveAttribute('data-room', '前厅');
  await expect(page.getByTestId('dpad-up')).toBeVisible();
  await expect(page.getByTestId('reality-interact')).toBeVisible();
  await holdDpad(page, 'up', 1120);
  await expect(state).toHaveAttribute('data-room', '档案廊');
  await page.getByTestId('reality-switch-beta').click();
  await expect(state).toHaveAttribute('data-reality', 'beta');
  await page.getByTestId('reality-switch-alpha').click();
  await expect(state).toHaveAttribute('data-reality', 'alpha');
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(2);
});

test.describe('landscape phone', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test('landscape: bottom navigation, labs and reality controls stay usable without horizontal overflow', async ({ page }) => {
    test.setTimeout(90_000);
    await onboard(page, '横屏测试员');

    const mobileNav = page.getByRole('navigation', { name: '移动端导航' });
    await expect(mobileNav).toBeVisible();
    await expect(page.locator('.sidebar')).toBeHidden();

    const routes: [string, string][] = [
      ['/', 'lobby-story-cta'],
      ['/lab/math', 'math-expression'],
      ['/lab/reality', 'reality-canvas'],
      ['/lab/workshop', 'template-predator'],
      ['/profile', 'profile-name'],
    ];
    for (const [path, testId] of routes) {
      await go(page, path);
      await expect(page.getByTestId(testId).first()).toBeVisible();
      await page.waitForTimeout(150);
      expect(await horizontalOverflow(page), `horizontal overflow on ${path} (landscape)`).toBeLessThanOrEqual(2);
    }

    await go(page, '/lab/reality');
    const state = page.getByTestId('reality-state');
    await expect(state).toHaveAttribute('data-room', '前厅');
    await expect(page.getByTestId('dpad-up')).toBeVisible();
    await expect(page.getByTestId('reality-interact')).toBeVisible();
    await page.getByTestId('reality-switch-gamma').click();
    await expect(state).toHaveAttribute('data-reality', 'gamma');
  });
});

test.describe('tablet portrait', () => {
  test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });

  test('tablet: touch navigation, laboratory content and workshop remain usable without horizontal overflow', async ({ page }) => {
    test.setTimeout(90_000);
    await onboard(page, '平板测试员');

    const mobileNav = page.getByRole('navigation', { name: '移动端导航' });
    await expect(mobileNav).toBeVisible();
    await expect(page.locator('.sidebar')).toBeHidden();

    const routes: [string, string][] = [
      ['/', 'lobby-story-cta'],
      ['/lab/math', 'math-expression'],
      ['/lab/data', 'archive-answer'],
      ['/lab/network', 'net-send'],
      ['/lab/reality', 'reality-canvas'],
      ['/lab/workshop', 'template-predator'],
      ['/gallery', 'gallery-search'],
      ['/profile', 'profile-name'],
    ];
    for (const [path, testId] of routes) {
      await go(page, path);
      await expect(page.getByTestId(testId).first()).toBeVisible();
      await page.waitForTimeout(150);
      expect(await horizontalOverflow(page), `horizontal overflow on ${path} (tablet)`).toBeLessThanOrEqual(2);
    }

    // The workshop template opens correctly with touch-sized controls at tablet width.
    await go(page, '/lab/workshop');
    await page.getByTestId('template-predator').tap();
    await expect(page.getByTestId('editor-title')).toBeVisible();
    await expect(page.getByTestId('editor-publish')).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(2);
  });
});
