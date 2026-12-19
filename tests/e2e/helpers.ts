import { expect, type Page } from '@playwright/test';

export const SAVE_KEY = 'idea-lab-save-v1';

export async function onboard(page: Page, name = '测试研究员'): Promise<void> {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByTestId('onboarding-name').fill(name);
  await page.getByTestId('onboarding-submit').click();
  await page.getByTestId('onboarding-lobby').click();
  await expect(page.getByTestId('lobby-story-cta')).toBeVisible();
}

/** Navigate inside the hash router without reloading the page. */
export async function go(page: Page, path: string): Promise<void> {
  await page.evaluate((hash) => {
    window.location.hash = `#${hash}`;
  }, path);
  await page.waitForTimeout(120);
}

export async function savedState(page: Page): Promise<any | null> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }, SAVE_KEY);
}

export async function waitForFlag(page: Page, flag: string, timeout = 12_000): Promise<void> {
  await expect
    .poll(async () => {
      const s = await savedState(page);
      return Boolean(s?.progress?.flags?.[flag]);
    }, { timeout })
    .toBe(true);
}

export async function waitForSave(page: Page, predicate: (state: any) => boolean, timeout = 12_000): Promise<void> {
  await expect
    .poll(async () => {
      const s = await savedState(page);
      return s ? predicate(s) : false;
    }, { timeout })
    .toBe(true);
}

/** Hold a keyboard movement key for a number of milliseconds. */
export async function holdKey(page: Page, key: string, ms: number): Promise<void> {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
  await page.waitForTimeout(140);
}

export async function clickTab(page: Page, name: string | RegExp): Promise<void> {
  await page.getByRole('tab', { name }).click();
  await page.waitForTimeout(200);
}

/** Press and hold a reality D-pad button with a real pointer (works in mobile emulation too). */
export async function holdDpad(page: Page, dir: 'up' | 'down' | 'left' | 'right', ms: number): Promise<void> {
  const box = await page.getByTestId(`dpad-${dir}`).boundingBox();
  if (!box) throw new Error(`D-pad button dpad-${dir} is not visible`);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
  await page.waitForTimeout(180);
}

/** Walk the reality-lab avatar to a world coordinate (tile units) using the keyboard and live telemetry. */
export async function walkTo(page: Page, target: { x: number; y: number }, tolerance = 0.12): Promise<void> {
  for (let i = 0; i < 220; i++) {
    const pos = await playerPosition(page);
    if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y)) {
      await page.waitForTimeout(120);
      continue;
    }
    const dx = target.x - pos.x;
    const dy = target.y - pos.y;
    if (Math.abs(dx) <= tolerance && Math.abs(dy) <= tolerance) return;
    // Correct the dominant axis first; small perpendicular drift is handled on later iterations.
    const horizontal = Math.abs(dx) > Math.abs(dy);
    const key = horizontal ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : dy > 0 ? 'ArrowDown' : 'ArrowUp';
    const dist = horizontal ? Math.abs(dx) : Math.abs(dy);
    const ms = Math.max(35, Math.min(420, Math.round((dist / 4.4) * 1000)));
    await page.keyboard.down(key);
    await page.waitForTimeout(ms);
    await page.keyboard.up(key);
    await page.waitForTimeout(105);
    // If a door frame or wall corner blocks the dominant axis (e.g. drifting to the very edge
    // of a one-tile corridor), step along the perpendicular axis to free the avatar.
    const after = await playerPosition(page);
    if (Number.isFinite(after.x) && Number.isFinite(after.y) && Math.hypot(after.x - pos.x, after.y - pos.y) < 0.02) {
      const perpKey = horizontal ? (dy > 0 ? 'ArrowDown' : 'ArrowUp') : dx > 0 ? 'ArrowRight' : 'ArrowLeft';
      await page.keyboard.down(perpKey);
      await page.waitForTimeout(95);
      await page.keyboard.up(perpKey);
      await page.waitForTimeout(105);
    }
  }
  const last = await playerPosition(page);
  throw new Error(`walkTo(${target.x}, ${target.y}) did not converge; last position (${last.x}, ${last.y})`);
}

export async function playerPosition(page: Page): Promise<{ x: number; y: number; room: string; nearby: string }> {
  return page.evaluate(() => {
    const el = document.querySelector('[data-testid="reality-state"]') as HTMLElement | null;
    return {
      x: Number(el?.dataset.x),
      y: Number(el?.dataset.y),
      room: el?.dataset.room ?? '',
      nearby: el?.dataset.nearby ?? '',
    };
  });
}

export async function closeShareModal(page: Page): Promise<void> {
  const modal = page.getByTestId('share-modal');
  await expect(modal).toBeVisible();
  // The modal header also has an X button labelled 关闭; the footer button comes last.
  await modal.getByRole('button', { name: '关闭', exact: true }).last().click();
  await expect(modal).toBeHidden();
}
