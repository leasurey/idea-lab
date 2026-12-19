import { test, expect } from '@playwright/test';
import { onboard, savedState, waitForFlag, waitForSave } from './helpers';

test('beginner guide: one-tap steps open the exact tab, react to real progress and carry the player through act 1 into act 2', async ({ page }) => {
  test.setTimeout(120_000);
  await onboard(page, '新手引导测试员');

  // The lobby shows exactly one plain-language next step.
  const lobbyGuide = page.getByTestId('lobby-guide');
  await expect(lobbyGuide).toBeVisible();
  await expect(lobbyGuide).toContainText('先画一条曲线');
  await expect(page.getByTestId('guide-buddy')).toBeVisible();

  // Deep link to the math function tab; the dive transition must never block the click.
  await page.getByTestId('lobby-guide-go').click();
  await expect(page).toHaveURL(/\/lab\/math\?tab=function/);
  await expect(page.getByTestId('math-record')).toBeVisible();
  await page.getByTestId('math-record').click();
  await waitForFlag(page, 'math.boot');

  // After recording, the helper immediately advances to "visit another lab".
  await page.getByTestId('guide-buddy').click();
  const panel = page.getByTestId('guide-panel');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('第一幕 · 第 2 步');
  await expect(panel).toContainText('再去另一间实验室逛逛');
  await page.getByTestId('guide-go').click();
  await expect(page).toHaveURL(/\/lab\/reality/);
  await expect(page.getByTestId('reality-canvas')).toBeVisible();

  // Third and final act-1 step: submit in the story archive.
  await page.getByTestId('guide-buddy').click();
  await expect(panel).toContainText('第一幕 · 可以交卷了');
  await expect(panel).toContainText('第一幕做完了');
  await page.getByTestId('guide-go').click();
  await expect(page).toHaveURL(/\/story/);
  await expect(panel).toBeHidden();

  // Skip the opening record, submit act 1, skip both the closing and the act-2 opening records.
  await page.getByTestId('dialogue-skip').click();
  await waitForSave(page, (s) => s.progress.introSeen >= 1);
  await expect(page.getByTestId('submit-act')).toBeEnabled();
  await page.getByTestId('submit-act').click();
  await expect(page.getByTestId('dialogue-stage')).toBeVisible();
  await page.getByTestId('dialogue-skip').click();
  await waitForSave(page, (s) => s.progress.act === 2, 10_000);
  await page.waitForTimeout(350);
  const skip = page.getByTestId('dialogue-skip');
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await waitForSave(page, (s) => s.progress.introSeen >= 2, 10_000);

  // Act 2's first step deep-links straight into the archive-diff tab.
  await page.getByTestId('guide-buddy').click();
  await expect(panel).toContainText('第二幕 · 第 1 步');
  await expect(panel).toContainText('找出被改掉的温度');
  await expect(panel).toContainText('21.5');
  await page.getByTestId('guide-go').click();
  await expect(page).toHaveURL(/\/lab\/data\?tab=archive/);
  await expect(page.getByTestId('archive-answer')).toBeVisible();
  await expect(page.getByRole('tab', { name: '档案差分' })).toHaveAttribute('aria-selected', 'true');

  await waitForSave(page, (s) => s.progress.labsVisited.includes('data'));
  const state = await savedState(page);
  expect(state.progress.act).toBe(2);
  expect(state.progress.labsVisited).toEqual(expect.arrayContaining(['math', 'reality', 'data']));
});
