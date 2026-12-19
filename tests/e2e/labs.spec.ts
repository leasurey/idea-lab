import { test, expect } from '@playwright/test';
import { clickTab, go, onboard, playerPosition, savedState, waitForFlag, waitForSave, walkTo } from './helpers';
import { solveLightPuzzle } from './labTasks';

test('math lab: function observation, symbolic derivatives and logistic chaos record real results', async ({ page }) => {
  await onboard(page, '数学测试员');
  await go(page, '/lab/math');
  await expect(page.getByTestId('math-expression')).toHaveValue(/sin/);
  await page.getByTestId('math-record').click();
  await waitForFlag(page, 'math.boot');

  await clickTab(page, '连续求导');
  await page.getByTestId('derivative-expression').fill('x^3 + sin(x)');
  await expect(page.getByTestId('derivative-formulas')).toContainText('cos');
  await page.getByTestId('deriv-order-3').click();
  await expect(page.getByTestId('derivative-formulas')).toContainText('3');
  await page.getByTestId('derivative-record').click();
  await waitForFlag(page, 'math.derivative');

  await clickTab(page, 'Logistic 混沌');
  await expect(page.getByTestId('chaos-lyapunov')).toBeVisible();
  await waitForFlag(page, 'math.chaos');
  // r = 3.9 is chaotic: Lyapunov exponent must be positive and no short period should be reported.
  await expect(page.getByTestId('chaos-lyapunov')).not.toHaveText('—');
  const lyap = Number(await page.getByTestId('chaos-lyapunov').innerText());
  expect(lyap).toBeGreaterThan(0.05);
  await page.getByTestId('chaos-record').click();

  await waitForSave(page, (s) => s.progress.logs.some((l: any) => l.title.includes('Logistic 混沌')) && s.counters.experiments >= 3);
  const state = await savedState(page);
  expect(state.progress.flags['math.chaos']).toBe(true);
  expect(state.progress.flags['math.derivative']).toBe(true);
  expect(state.progress.evidence.length).toBeGreaterThan(0);
});

test('data lab: archive reconstruction and index tracking validate correct answers', async ({ page }) => {
  await onboard(page, '数据测试员');
  await go(page, '/lab/data');
  await page.getByTestId('archive-answer').fill('21.5');
  await page.getByTestId('archive-submit').click();
  await expect(page.getByTestId('archive-result')).toBeVisible();
  await waitForFlag(page, 'data.anomaly');

  await clickTab(page, '索引追踪');
  // IDX-01: after swap, add, right-rotate and set, a[2] is 12 (not the raw initial 19 or first element).
  await page.getByTestId('array-answer').fill('12');
  await page.getByTestId('array-submit').click();
  await expect(page.getByTestId('array-result')).toBeVisible();
  await expect(page.getByTestId('array-result')).toContainText('12');
  await waitForFlag(page, 'data.index');
});

test('network lab: all three fault missions can be repaired and verified through the topology editor', async ({ page }) => {
  test.setTimeout(150_000);
  await onboard(page, '网络测试员');
  await go(page, '/lab/network');
  await expect(page.getByTestId('net-send')).toBeVisible();
  await expect(page.getByRole('tab', { name: /故障排查/ })).toBeVisible();
  await clickTab(page, /故障排查/);

  // Mission 1 — broken DNS A record.
  await page.getByTestId('mission-1').click();
  await expect(page.getByTestId('mission-1')).toHaveClass(/active/);
  await page.getByTestId('topology-node-dns1').click();
  await expect(page.getByTestId('node-dns')).toBeVisible();
  await page.getByTestId('node-dns').fill('idea.lab=10.0.2.80');
  await page.getByTestId('node-apply').click();
  await page.getByTestId('mission-verify').click();
  await expect(page.getByTestId('trace-result')).toHaveClass(/ok/);
  await waitForFlag(page, 'network.mission.1', 15_000);
  await waitForFlag(page, 'network.fault', 15_000);

  // Mission 2 — missing static route on R1.
  await page.getByTestId('mission-2').click();
  await page.waitForTimeout(250);
  await page.getByTestId('topology-node-r1').click();
  await expect(page.getByTestId('node-routes')).toBeVisible();
  await page.getByTestId('node-routes').fill('10.0.2.0/24 via 10.0.2.1');
  await page.getByTestId('node-apply').click();
  await page.getByTestId('mission-verify').click();
  await expect(page.getByTestId('trace-result')).toHaveClass(/ok/);
  await waitForFlag(page, 'network.mission.2', 15_000);

  // Mission 3 — proxy forwards to the wrong upstream port.
  await page.getByTestId('mission-3').click();
  await page.waitForTimeout(250);
  await page.getByTestId('topology-node-proxy1').click();
  await expect(page.getByTestId('node-proxy-port')).toBeVisible();
  await page.getByTestId('node-proxy-host').fill('10.0.2.80');
  await page.getByTestId('node-proxy-port').fill('80');
  await page.getByTestId('node-apply').click();
  await page.getByTestId('mission-verify').click();
  await expect(page.getByTestId('trace-result')).toHaveClass(/ok/);
  await waitForFlag(page, 'network.mission.3', 15_000);
  await waitForFlag(page, 'network.proxy', 15_000);
  await waitForFlag(page, 'network.trace', 15_000);

  await expect
    .poll(async () => {
      const s = await savedState(page);
      return s.progress.logs.filter((l: any) => l.title.startsWith('故障修复')).length;
    }, { timeout: 10_000 })
    .toBe(3);
});

test('cognition lab: a coherent report is accepted, while a mismatched one is rejected with feedback', async ({ page }) => {
  await onboard(page, '认知测试员');
  await go(page, '/lab/cognition');
  await expect(page.getByTestId('cog-submit')).toBeVisible();

  // Deliberately mismatched: choose "engineer" but supply observer evidence.
  await page.getByTestId('interp-engineer').click();
  await page.getByTestId('evidence-e1').click();
  await page.getByTestId('evidence-e4').click();
  await page.getByTestId('strength-moderate').click();
  await page.getByTestId('issue-reference').click();
  await page.getByTestId('cog-submit').click();
  await expect(page.getByTestId('cog-feedback')).toBeVisible();
  const feedbackText = await page.getByTestId('cog-feedback').innerText();
  expect(feedbackText.length).toBeGreaterThan(10);
  let state = await savedState(page);
  expect(state.progress.flags['cognition.case.1']).toBeUndefined();

  // Now align the interpretation with its supporting evidence (observer ← e1, e4).
  await page.getByTestId('interp-observer').click();
  await page.getByTestId('cog-submit').click();
  await waitForFlag(page, 'cognition.case.1');
  await waitForFlag(page, 'cognition.analysis');
  await expect(page.getByTestId('cog-feedback')).toContainText('自洽');
  state = await savedState(page);
  expect(state.progress.logs.some((l: any) => l.title.includes('论证报告'))).toBe(true);
});

test('reality lab: explore three realities, collect the three clues by walking, and unlock the core with 749', async ({ page }) => {
  test.setTimeout(180_000);
  await onboard(page, '现实测试员');
  await go(page, '/lab/reality');
  const stateEl = page.getByTestId('reality-state');
  await expect(stateEl).toHaveAttribute('data-reality', 'alpha');
  await waitForFlag(page, 'reality.enter');
  await expect.poll(async () => Number(await stateEl.getAttribute('data-x'))).toBeGreaterThan(4);
  expect(Number(await stateEl.getAttribute('data-y'))).toBeCloseTo(8.5, 1);

  // α: lobby -> archive through the (4,5) door -> observation through the (9,3) door -> telescope.
  await walkTo(page, { x: 4.5, y: 3.5 });
  await expect(stateEl).toHaveAttribute('data-room', '档案廊');
  await walkTo(page, { x: 15.1, y: 3.5 });
  await expect(stateEl).toHaveAttribute('data-room', '观测室');
  await walkTo(page, { x: 15.3, y: 2.35 });
  await expect(stateEl).toHaveAttribute('data-nearby', 'telescope');
  await page.getByTestId('reality-interact').click();
  await solveLightPuzzle(page);
  await expect(page.getByTestId('reality-dialog')).toContainText('相位一');
  await expect(page.getByTestId('reality-dialog')).toContainText('7');
  await page.getByTestId('reality-dialog-close').click();
  await waitForFlag(page, 'reality.clue.1');

  // Back to the lobby before switching, because β closes the archive door.
  await walkTo(page, { x: 15.1, y: 3.5 });
  await walkTo(page, { x: 4.5, y: 3.5 });
  await walkTo(page, { x: 4.5, y: 8.4 });
  await page.getByTestId('reality-switch-beta').click();
  await expect(stateEl).toHaveAttribute('data-reality', 'beta');
  await expect(stateEl).toHaveAttribute('data-room', '前厅');
  // β: drifting cabinet in the lobby.
  await walkTo(page, { x: 2.6, y: 8.3 });
  await expect(stateEl).toHaveAttribute('data-nearby', 'cabinet');
  await page.getByTestId('reality-interact').click();
  await expect(page.getByTestId('reality-dialog')).toContainText('相位二');
  await expect(page.getByTestId('reality-dialog')).toContainText('4');
  await page.getByTestId('reality-dialog-close').click();
  await waitForFlag(page, 'reality.clue.2');

  // γ: archive through the open door; the residual terminal sits at (6.2, 2.2).
  await page.getByTestId('reality-switch-gamma').click();
  await expect(stateEl).toHaveAttribute('data-reality', 'gamma');
  await walkTo(page, { x: 4.5, y: 8.3 });
  await walkTo(page, { x: 4.5, y: 3.5 });
  await walkTo(page, { x: 6.0, y: 2.5 });
  await expect(stateEl).toHaveAttribute('data-nearby', 'residual');
  await page.getByTestId('reality-interact').click();
  await expect(page.getByTestId('reality-dialog')).toContainText('相位三');
  await expect(page.getByTestId('reality-dialog')).toContainText('9');
  await page.getByTestId('reality-dialog-close').click();
  await waitForFlag(page, 'reality.clue.3');
  await expect(stateEl).toHaveAttribute('data-clues', '111');

  // γ: back down through the archway door, then right through the open hall->core door at (9,8).
  await walkTo(page, { x: 6.0, y: 3.5 });
  await walkTo(page, { x: 4.5, y: 3.5 });
  await walkTo(page, { x: 4.5, y: 8.4 });
  // Phase slalom: γ → β → γ across the two-lane corridor to the core terminal.
  await walkTo(page, { x: 10.35, y: 8.5 });
  await walkTo(page, { x: 10.35, y: 9.5 });
  await walkTo(page, { x: 11.5, y: 9.5 });
  await expect(page.getByTestId('reality-gate-hint')).toBeVisible();
  await page.keyboard.press('Shift');
  await expect(stateEl).toHaveAttribute('data-reality', 'beta');
  await walkTo(page, { x: 12.5, y: 9.5 });
  await walkTo(page, { x: 12.5, y: 8.5 });
  await page.getByTestId('reality-jump').click();
  await expect(stateEl).toHaveAttribute('data-reality', 'gamma');
  await walkTo(page, { x: 13.5, y: 8.5 });
  await walkTo(page, { x: 14.2, y: 8.6 });
  await expect(stateEl).toHaveAttribute('data-room', '核心终端室');
  await expect(stateEl).toHaveAttribute('data-nearby', 'terminal');
  await page.getByTestId('reality-interact').click();
  await expect(page.getByTestId('code-modal')).toBeVisible();
  for (const digit of ['7', '4', '9']) await page.getByTestId(`code-key-${digit}`).click();
  await page.getByTestId('code-submit').click();
  await expect(page.getByTestId('reality-reveal')).toBeVisible();
  await expect(page.getByTestId('reality-reveal')).toContainText('问题零');
  await expect(page.getByTestId('reality-reveal')).toContainText('如果一个系统已经知道所有已知答案，它是否还有必要继续研究？');
  await page.getByTestId('reveal-close').click();
  await waitForFlag(page, 'reality.solved');
  const state = await savedState(page);
  expect(state.progress.flags['reality.clue.1']).toBe(true);
  expect(state.progress.flags['reality.clue.2']).toBe(true);
  expect(state.progress.flags['reality.clue.3']).toBe(true);
  expect(state.progress.flags['reality.solved']).toBe(true);
  const pos = await playerPosition(page);
  expect(pos.x).toBeGreaterThan(12);
});
