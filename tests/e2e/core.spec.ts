import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { go, onboard, savedState, waitForFlag, waitForSave } from './helpers';

test('onboarding opens the lobby and all six labs are available from the start', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await onboard(page, '核心流程测试员');
  await expect(page.getByTestId('lobby-story-cta')).toBeVisible();
  await expect(page.getByRole('link', { name: /数学实验室/ }).first()).toBeVisible();
  for (const lab of ['数学实验室', '数据考古室', '网络实验室', '认知实验室', '平行现实区', '自由创造工坊']) {
    await expect(page.getByRole('link', { name: new RegExp(lab) }).first()).toBeVisible();
  }
  await expect(page.locator('body')).toContainText('全部开放');

  const labs: [string, string][] = [
    ['/lab/math', 'math-expression'],
    ['/lab/data', 'archive-answer'],
    ['/lab/network', 'net-send'],
    ['/lab/cognition', 'cog-submit'],
    ['/lab/reality', 'reality-canvas'],
    ['/lab/workshop', 'template-predator'],
  ];
  for (const [path, testId] of labs) {
    await go(page, path);
    await expect(page.getByTestId(testId)).toBeVisible();
  }

  await waitForSave(page, (s) => s.progress.labsVisited.length === 6);
  await go(page, '/profile');
  await expect(page.locator('body')).toContainText('已探索实验室');
  const state = await savedState(page);
  expect(state.progress.act).toBe(1);
  expect(state.profile.onboarded).toBe(true);
  expect(errors).toEqual([]);
});

test('story dialogue can be skipped and act objectives require real experiments', async ({ page }) => {
  await onboard(page, '剧情测试员');
  await go(page, '/story');
  const skip = page.getByTestId('dialogue-skip');
  await expect(skip).toBeVisible();
  await skip.click();
  await expect(page.locator('body')).toContainText('研究任务');
  for (let i = 1; i <= 5; i++) await expect(page.getByTestId(`story-step-${i}`)).toBeVisible();
  await expect(page.getByTestId('story-step-1')).toBeVisible();
  await expect(page.locator('body')).toContainText('不限制完成顺序');
  await waitForSave(page, (s) => s.progress.introSeen >= 1);
  const state = await savedState(page);
  expect(state.progress.act).toBe(1);
  expect(state.progress.flags['math.boot']).toBeUndefined();
  // The submit control is disabled until the opening objectives are really done.
  await expect(page.getByTestId('submit-act')).toBeDisabled();
  const bodyText = await page.locator('body').innerText();
  expect(bodyText).toContain('还有 2 项研究任务');
});

test('theme, persistence, export and import of the local save work through the UI', async ({ page }) => {
  await onboard(page, '存档测试员');

  // Cycle system → light.
  const themeButton = page.getByRole('button', { name: /^主题：/ });
  await themeButton.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await waitForSave(page, (s) => s.profile.theme === 'light');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByTestId('lobby-story-cta')).toBeVisible();
  await expect(page.getByText('存档测试员').first()).toBeVisible();

  // Back to dark for the remaining checks.
  await page.getByRole('button', { name: /^主题：/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  // A real math observation creates a log, which should survive reload through localStorage.
  await go(page, '/lab/math');
  await page.getByTestId('math-record').click();
  await waitForFlag(page, 'math.boot');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('math-expression')).toBeVisible();
  await waitForSave(page, (s) => s.progress.flags['math.boot'] === true && s.progress.logs.length >= 1);

  // Export the save from the profile page.
  await go(page, '/profile');
  await page.getByRole('tab', { name: '存档与设置' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('save-export').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/idea-lab-save.*\.json$/);
  const exportedPath = await download.path();
  const exported = JSON.parse(fs.readFileSync(exportedPath, 'utf8'));
  expect(exported.app).toBe('idea-lab');
  expect(exported.kind).toBe('save');
  expect(exported.state.profile.name).toBe('存档测试员');
  expect(exported.state.progress.flags['math.boot']).toBe(true);

  // Modify the exported save and import it back through the paste box.
  exported.state.profile.name = '导入恢复员';
  exported.state.progress.xp = 95;
  const importPayload = JSON.stringify(exported);
  await page.getByTestId('save-import-text').fill(importPayload);
  await page.getByTestId('save-import-validate').click();
  await page.getByRole('button', { name: '覆盖并导入' }).click();
  await waitForSave(page, (s) => s.profile.name === '导入恢复员' && s.progress.xp === 95);
  await expect(page.getByText('导入恢复员').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Lv.2 助理研究员');

  // A successful import returns to the overview tab; reopen settings before testing invalid input.
  await expect(page.getByRole('tab', { name: '档案总览' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: '存档与设置' }).click();
  await expect(page.getByTestId('save-import-text')).toBeVisible();

  // Invalid save text is rejected with a visible error and does not overwrite the state.
  await page.getByTestId('save-import-text').fill('{"app":"not-idea-lab"}');
  await page.getByTestId('save-import-validate').click();
  await expect(page.getByRole('alert')).toContainText('存档');
  const after = await savedState(page);
  expect(after.profile.name).toBe('导入恢复员');
});

test('hypothesis board: create a hypothesis, link the latest log, verify it and persist across reload', async ({ page }) => {
  test.setTimeout(60_000);
  await onboard(page, '假设测试员');

  // Create a real lab log first so the hypothesis can be linked to it.
  await go(page, '/lab/math');
  await page.getByTestId('math-record').click();
  await waitForFlag(page, 'math.boot');

  await page.getByRole('button', { name: /日志与假设/ }).click();
  await page.getByRole('tab', { name: /假设板/ }).click();
  const question = 'r 超过 3.57 后，初值的微小差异会被指数放大';
  await expect(page.getByTestId('hypothesis-question')).toBeVisible();
  await page.getByTestId('hypothesis-question').fill(question);
  await page.locator('input[placeholder^="例如：x0 增加"]').fill('两条初值相差 1e-9 的轨迹在 40 步后差值会超过 0.05');
  await page.getByTestId('hypothesis-submit').click();
  await waitForSave(page, (s) => s.progress.hypotheses.length === 1 && s.progress.hypotheses[0].status === 'open' && s.progress.hypotheses[0].question === question);

  const card = page.locator('.hyp-card').first();
  await expect(card).toContainText(question);
  await expect(card).toContainText('尚未关联实验日志');

  await card.getByRole('button', { name: '关联最新日志' }).click();
  await waitForSave(page, (s) => Boolean(s.progress.hypotheses[0].logId));
  await expect(card).toContainText('关联日志：');

  await card.getByRole('button', { name: '得到支持', exact: true }).click();
  await waitForSave(page, (s) => s.progress.hypotheses[0].status === 'supported');
  await expect(page.getByText('成就解锁：猜想与检验').last()).toBeVisible();
  await expect(card.getByRole('button', { name: '得到支持', exact: true })).toBeDisabled();

  // The verified hypothesis, its status and its linked log survive a full reload.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await go(page, '/lab/math');
  await page.getByRole('button', { name: /日志与假设/ }).click();
  await page.getByRole('tab', { name: /假设板/ }).click();
  const persisted = page.locator('.hyp-card').first();
  await expect(persisted).toContainText(question);
  await expect(persisted).toContainText('关联日志：');
  await expect(persisted.getByRole('button', { name: '得到支持', exact: true })).toBeDisabled();
});
