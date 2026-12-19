import { test, expect, type Page } from '@playwright/test';
import { go, onboard, savedState, waitForSave } from './helpers';
import {
  doChaos,
  doCognitionCase1,
  doDataAnomaly,
  doDataStructure,
  doMathBoot,
  doNetworkFault,
  doRealitySolution,
  visitDataLab,
} from './labTasks';

async function advanceAct(page: Page, expectedAct: number): Promise<void> {
  await expect(page.getByTestId('submit-act')).toBeEnabled();
  await page.getByTestId('submit-act').click();
  await expect(page.getByTestId('dialogue-stage')).toBeVisible();
  // Skip the closing record; this advances the act.
  await page.getByTestId('dialogue-skip').click();
  await waitForSave(page, (s) => s.progress.act === expectedAct, 10_000);
  await page.waitForTimeout(350);
  // The new act's opening record auto-plays if it has not been seen yet.
  const skip = page.getByTestId('dialogue-skip');
  if (await skip.isVisible().catch(() => false)) {
    await skip.click();
    await waitForSave(page, (s) => s.progress.introSeen >= expectedAct, 10_000);
  }
}

test('main story can be completed end-to-end with real experiments, from act 1 to ending selection', async ({ page }) => {
  test.setTimeout(300_000);
  page.setDefaultTimeout(15_000);
  await onboard(page, '主线通关测试员');

  /* ---------------------------------- Act 1 ---------------------------------- */
  await go(page, '/story');
  await expect(page.getByTestId('dialogue-skip')).toBeVisible();
  await page.getByTestId('dialogue-skip').click();
  await waitForSave(page, (s) => s.progress.introSeen >= 1);
  await expect(page.getByTestId('submit-act')).toBeDisabled();

  await doMathBoot(page);
  await visitDataLab(page);
  await go(page, '/story');
  await expect(page.getByTestId('submit-act')).toBeEnabled();
  await advanceAct(page, 2);
  await expect(page.locator('body')).toContainText('异常记录');

  /* ---------------------------------- Act 2 ---------------------------------- */
  await expect(page.getByTestId('submit-act')).toBeDisabled();
  await doDataAnomaly(page);
  await doChaos(page);
  await doNetworkFault(page);
  await go(page, '/story');
  await expect(page.getByTestId('submit-act')).toBeEnabled();
  await advanceAct(page, 3);
  await expect(page.locator('body')).toContainText('交叉验证');

  /* ---------------------------------- Act 3 ---------------------------------- */
  await expect(page.getByTestId('submit-act')).toBeDisabled();
  await doDataStructure(page);
  await doCognitionCase1(page);
  let state = await savedState(page);
  expect(state.progress.flags['network.trace']).toBe(true);
  await go(page, '/story');
  await expect(page.getByTestId('submit-act')).toBeEnabled();
  await advanceAct(page, 4);
  await expect(page.locator('body')).toContainText('未完成的答案');

  /* ---------------------------------- Act 4 ---------------------------------- */
  await expect(page.getByTestId('submit-act')).toBeDisabled();
  await doRealitySolution(page);
  state = await savedState(page);
  expect(state.progress.flags['reality.clue.1']).toBe(true);
  expect(state.progress.flags['reality.clue.2']).toBe(true);
  expect(state.progress.flags['reality.clue.3']).toBe(true);
  expect(state.progress.flags['reality.solved']).toBe(true);
  await go(page, '/story');
  await expect(page.getByTestId('submit-act')).toBeEnabled();
  await advanceAct(page, 5);

  /* ----------------------------- Act 5: endings ------------------------------ */
  const chooser = page.getByTestId('ending-chooser');
  await expect(chooser).toBeVisible();
  await expect(chooser).toContainText('如果一个系统已经知道所有已知答案，它是否还有必要继续研究？');
  for (const id of ['coquestion', 'blank', 'archive']) {
    await expect(page.getByTestId(`ending-card-${id}`)).toBeVisible();
    await expect(page.getByTestId(`choose-ending-${id}`)).toBeVisible();
  }
  state = await savedState(page);
  expect(state.progress.act).toBe(5);
  expect(state.progress.ending).toBeNull();

  // Choose the first ending and confirm.
  await page.getByTestId('choose-ending-coquestion').click();
  await page.getByRole('button', { name: '确认这个选择' }).click();
  const result = page.getByTestId('ending-result');
  await expect(result).toBeVisible();
  await expect(result).toContainText('共同提问');
  await expect(result).toContainText('这个选择保留了什么');
  await expect(result).toContainText('这个选择需要承担什么');
  await waitForSave(page, (s) => s.progress.ending === 'coquestion' && s.progress.endings.includes('coquestion'));
  state = await savedState(page);
  expect(state.progress.flags['ending.coquestion']).toBe(true);
  const evidenceAfterFirst = state.progress.evidence;
  expect(evidenceAfterFirst.length).toBeGreaterThanOrEqual(10);

  // Rechoose: the previous ending stays collected, and a second ending can be archived.
  await page.getByTestId('rechoose-ending').click();
  await page.getByRole('button', { name: '重新选择' }).click();
  await expect(chooser).toBeVisible();
  await expect(page.getByTestId('ending-card-coquestion')).toContainText('已体验');
  await page.getByTestId('choose-ending-blank').click();
  await page.getByRole('button', { name: '确认这个选择' }).click();
  await expect(result).toBeVisible();
  await expect(result).toContainText('留白');
  await waitForSave(page, (s) => s.progress.ending === 'blank' && s.progress.endings.includes('coquestion') && s.progress.endings.includes('blank'));
  state = await savedState(page);
  expect(state.progress.flags['ending.blank']).toBe(true);
  expect(state.progress.evidence.length).toBeGreaterThanOrEqual(evidenceAfterFirst.length);

  // The chosen ending is reflected in the lobby state line.
  await go(page, '/');
  await expect(page.getByTestId('lobby-story-cta')).toBeVisible();
  await expect(page.locator('body')).toContainText('问题零保持空白。这里有一个尚未被占据的位置。');
});
