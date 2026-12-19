import { expect, type Page } from '@playwright/test';
import { clickTab, go, waitForFlag, waitForSave, walkTo } from './helpers';

/** Real math observation: records math.boot and one log. */
export async function doMathBoot(page: Page): Promise<void> {
  await go(page, '/lab/math');
  await page.getByTestId('math-record').click();
  await waitForFlag(page, 'math.boot');
}

/** Enter the data lab (counts as a visited lab). */
export async function visitDataLab(page: Page): Promise<void> {
  await go(page, '/lab/data');
  await expect(page.getByTestId('archive-answer')).toBeVisible();
  await waitForSave(page, (s) => s.progress.labsVisited.includes('data'));
}

/** Solve archive A-17 and the LAB1 structure record. */
export async function doDataAnomaly(page: Page): Promise<void> {
  await go(page, '/lab/data');
  await page.getByTestId('archive-answer').fill('21.5');
  await page.getByTestId('archive-submit').click();
  await expect(page.getByTestId('archive-result')).toBeVisible();
  await waitForFlag(page, 'data.anomaly');
}

export async function doDataStructure(page: Page): Promise<void> {
  await go(page, '/lab/data');
  await clickTab(page, '结构还原');
  const sequence = ['ascii4', 'u8', 'u8', 'u16', 'u32', 'i16', 'checksum16'];
  for (const token of sequence) {
    await page.getByTestId('struct-type-select').selectOption(token);
    await page.getByTestId('struct-add').click();
  }
  await waitForFlag(page, 'data.reconstruct');
}

/** Logistic map at r = 3.9 marks math.chaos automatically; record the observation too. */
export async function doChaos(page: Page): Promise<void> {
  await go(page, '/lab/math');
  await clickTab(page, 'Logistic 混沌');
  await waitForFlag(page, 'math.chaos');
  await page.getByTestId('chaos-record').click();
}

/** Repair mission 1 (DNS record) and verify the packet. */
export async function doNetworkFault(page: Page): Promise<void> {
  await go(page, '/lab/network');
  await clickTab(page, /故障排查/);
  await page.getByTestId('mission-1').click();
  await expect(page.getByTestId('mission-1')).toHaveClass(/active/);
  await page.getByTestId('topology-node-dns1').click();
  await page.getByTestId('node-dns').fill('idea.lab=10.0.2.80');
  await page.getByTestId('node-apply').click();
  await page.getByTestId('mission-verify').click();
  await expect(page.getByTestId('trace-result')).toHaveClass(/ok/);
  await waitForFlag(page, 'network.mission.1', 15_000);
  await waitForFlag(page, 'network.fault', 15_000);
  await waitForFlag(page, 'network.trace', 15_000);
}

/** Build a coherent argument for COG-01: observer interpretation with e1/e4, moderate, reference. */
export async function doCognitionCase1(page: Page): Promise<void> {
  await go(page, '/lab/cognition');
  await page.getByTestId('interp-observer').click();
  await page.getByTestId('evidence-e1').click();
  await page.getByTestId('evidence-e4').click();
  await page.getByTestId('strength-moderate').click();
  await page.getByTestId('issue-reference').click();
  await page.getByTestId('cog-submit').click();
  await waitForFlag(page, 'cognition.analysis');
  await waitForFlag(page, 'cognition.case.1');
}

/** Solve the α observation-room light puzzle: rotate the three mirrors once each and claim phase one. */
export async function solveLightPuzzle(page: Page): Promise<void> {
  await expect(page.getByTestId('light-puzzle-modal')).toBeVisible();
  const puzzle = page.getByTestId('light-puzzle');
  await expect(puzzle).toHaveAttribute('data-solved', 'false');
  // The hint button must point at exactly one still-wrong mirror before any turn.
  await page.getByTestId('light-hint').click();
  await expect(page.locator('.light-hint-ring')).toHaveCount(1);
  const targets: Record<string, string> = { A: '/', B: '/', C: '\\' };
  for (const id of ['A', 'B', 'C'] as const) {
    await page.getByTestId(`light-mirror-${id}`).click();
    await expect(page.getByTestId(`light-mirror-${id}`)).toHaveAttribute('data-orientation', targets[id]);
  }
  await expect(puzzle).toHaveAttribute('data-solved', 'true');
  await expect(page.getByTestId('light-solved-banner')).toContainText('相位一');
  await page.getByTestId('light-claim').click();
}

/** Walk through α/β/γ, collect clues 7/4/9 and unlock the core terminal. Leaves the reveal modal closed. */
export async function doRealitySolution(page: Page): Promise<void> {
  await go(page, '/lab/reality');
  const stateEl = page.getByTestId('reality-state');
  await expect(stateEl).toHaveAttribute('data-reality', 'alpha');
  await waitForFlag(page, 'reality.enter');
  await expect.poll(async () => Number(await stateEl.getAttribute('data-x'))).toBeGreaterThan(4);

  await walkTo(page, { x: 4.5, y: 3.5 });
  await walkTo(page, { x: 15.1, y: 3.5 });
  await walkTo(page, { x: 15.3, y: 2.35 });
  await expect(stateEl).toHaveAttribute('data-nearby', 'telescope');
  await page.getByTestId('reality-interact').click();
  await solveLightPuzzle(page);
  await expect(page.getByTestId('reality-dialog')).toContainText('相位一');
  await page.getByTestId('reality-dialog-close').click();
  await waitForFlag(page, 'reality.clue.1');

  await walkTo(page, { x: 15.1, y: 3.5 });
  await walkTo(page, { x: 4.5, y: 3.5 });
  await walkTo(page, { x: 4.5, y: 8.4 });
  await page.getByTestId('reality-switch-beta').click();
  await expect(stateEl).toHaveAttribute('data-reality', 'beta');
  await walkTo(page, { x: 2.6, y: 8.3 });
  await expect(stateEl).toHaveAttribute('data-nearby', 'cabinet');
  await page.getByTestId('reality-interact').click();
  await expect(page.getByTestId('reality-dialog')).toContainText('相位二');
  await page.getByTestId('reality-dialog-close').click();
  await waitForFlag(page, 'reality.clue.2');

  await page.getByTestId('reality-switch-gamma').click();
  await expect(stateEl).toHaveAttribute('data-reality', 'gamma');
  await walkTo(page, { x: 4.5, y: 8.3 });
  await walkTo(page, { x: 4.5, y: 3.5 });
  await walkTo(page, { x: 6.0, y: 2.5 });
  await expect(stateEl).toHaveAttribute('data-nearby', 'residual');
  await page.getByTestId('reality-interact').click();
  await expect(page.getByTestId('reality-dialog')).toContainText('相位三');
  await page.getByTestId('reality-dialog-close').click();
  await waitForFlag(page, 'reality.clue.3');

  await walkTo(page, { x: 6.0, y: 3.5 });
  await walkTo(page, { x: 4.5, y: 3.5 });
  await walkTo(page, { x: 4.5, y: 8.4 });
  // Phase slalom: entry (10,8) in γ, down to the safe lower cell (11,9). γ seals (12,9) ahead;
  // Shift to β, step right to (12,9) and up to (12,8). β seals (13,8) and (13,9);
  // jump back to γ and walk out through (13,8) into the chamber.
  await walkTo(page, { x: 10.35, y: 8.5 });
  await walkTo(page, { x: 10.35, y: 9.5 });
  await walkTo(page, { x: 11.5, y: 9.5 });
  await expect(stateEl).toHaveAttribute('data-reality', 'gamma');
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
  await page.getByTestId('reveal-close').click();
  await waitForFlag(page, 'reality.solved');
}
