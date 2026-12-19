import { test, expect } from '@playwright/test';
import { closeShareModal, go, onboard, waitForSave } from './helpers';

test('full sharing loop: publish, gallery favorite, play, report, admin hide/restore, update, withdraw', async ({ browser }) => {
  test.setTimeout(180_000);
  const ADMIN_TOKEN = 'e2e-admin-token-123';
  const creatorCtx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN', colorScheme: 'dark' });
  const visitorCtx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN', colorScheme: 'dark' });
  const page = await creatorCtx.newPage();
  const visitor = await visitorCtx.newPage();
  page.setDefaultTimeout(15_000);
  visitor.setDefaultTimeout(15_000);
  const apiUrl = (path: string) => new URL(path, visitor.url() || 'http://127.0.0.1:8790').toString();

  try {
    /* ------------------------------ Creator publishes ------------------------------ */
    await onboard(page, '公开测试员');
    await go(page, '/lab/workshop');
    await expect(page.getByTestId('template-predator')).toBeVisible();
    await page.getByTestId('template-predator').click();
    await expect(page.getByTestId('editor-title')).toBeVisible();
    await page.getByTestId('editor-title').fill('E2E 公开实验：会循环的生态');
    await expect(page.getByTestId('editor-summary')).not.toHaveValue('');
    await expect(page.getByTestId('editor-publish')).toBeEnabled();
    await page.getByTestId('editor-publish').click();
    const shareModal = page.getByTestId('share-modal');
    await expect(shareModal).toBeVisible();
    await expect(shareModal).toContainText('已发布到实验广场');
    const shareUrl = await page.getByTestId('share-url').inputValue();
    expect(shareUrl).toMatch(/#\/play\?id=exp_[A-Za-z0-9_-]+$/);
    const remoteId = shareUrl.split('id=')[1];
    await closeShareModal(page);
    await waitForSave(page, (s) =>
      s.progress.customExperiments.some((e: any) => e.remoteId === remoteId && e.published === true && typeof e.editToken === 'string'),
    );

    /* ---------------------------- Visitor gallery & play --------------------------- */
    await onboard(visitor, '访客测试员');
    await visitor.goto('/#/gallery', { waitUntil: 'domcontentloaded' });
    await expect(visitor.getByTestId('gallery-status')).toHaveAttribute('data-online', 'true');
    await visitor.getByRole('tab', { name: /社区公开/ }).click();
    const cardKey = `remote:${remoteId}`;
    const card = visitor.getByTestId(`gallery-item-${cardKey}`);
    await expect(card).toBeVisible();
    await expect(card).toContainText('E2E 公开实验：会循环的生态');
    await expect(card).toContainText('公开测试员');

    const fav = visitor.getByTestId(`favorite-${cardKey}`);
    await expect(fav).toHaveAttribute('aria-pressed', 'false');
    await fav.click();
    await expect(fav).toHaveAttribute('aria-pressed', 'true');
    await expect(fav).toContainText('1');

    await visitor.getByTestId(`run-${cardKey}`).click();
    await expect(visitor).toHaveURL(new RegExp(`#/play\\?id=${remoteId}$`));
    await expect(visitor.getByText('E2E 公开实验：会循环的生态').first()).toBeVisible();
    await expect(visitor.getByTestId('play-runner-run')).toBeVisible();
    await expect(visitor.getByTestId('play-favorite')).toHaveAttribute('aria-pressed', 'true');
    await visitor.getByTestId('play-runner-run').click();
    await visitor.waitForTimeout(700);

    // Report from the play page.
    await visitor.getByTestId('play-report').click();
    await expect(visitor.getByTestId('play-report-submit')).toBeVisible();
    await visitor.getByTestId('play-report-reason').selectOption('不当内容');
    await visitor.getByTestId('play-report-detail').fill('E2E 自动化测试举报：用于验证审核台流程。');
    await visitor.getByTestId('play-report-submit').click();
    await expect(visitor.getByText(/举报已提交/).last()).toBeVisible();

    /* -------------------------------- Admin review -------------------------------- */
    await go(visitor, '/admin');
    await visitor.getByTestId('admin-token-input').fill(ADMIN_TOKEN);
    await visitor.getByTestId('admin-login').click();
    const adminCard = visitor.getByTestId(`admin-exp-${remoteId}`);
    await expect(adminCard).toBeVisible();
    await expect(adminCard).toContainText('公开中');
    await visitor.getByRole('tab', { name: /举报记录/ }).click();
    await expect(visitor.locator('body')).toContainText('E2E 自动化测试举报：用于验证审核台流程。');
    await visitor.getByRole('tab', { name: /实验列表/ }).click();

    await visitor.getByTestId(`admin-hide-${remoteId}`).click();
    await expect(adminCard).toContainText('已隐藏');
    await expect(visitor.getByTestId(`admin-restore-${remoteId}`)).toBeVisible();
    let apiRes = await visitor.request.get(apiUrl(`/api/experiments/${remoteId}`));
    expect(apiRes.status()).toBe(404);

    await visitor.getByTestId(`admin-restore-${remoteId}`).click();
    await expect(visitor.getByTestId(`admin-hide-${remoteId}`)).toBeVisible();
    await expect(adminCard).toContainText('公开中');
    apiRes = await visitor.request.get(apiUrl(`/api/experiments/${remoteId}`));
    expect(apiRes.status()).toBe(200);
    expect((await apiRes.json()).experiment.title).toBe('E2E 公开实验：会循环的生态');

    /* ---------------------------- Creator updates & withdraw ----------------------- */
    await page.getByTestId('editor-title').fill('E2E 公开实验：修订版');
    await expect(page.getByTestId('editor-publish')).toBeEnabled();
    await page.getByTestId('editor-publish').click();
    await expect(shareModal).toBeVisible();
    await expect(shareModal).toContainText('已发布到实验广场');
    await expect(page.getByTestId('share-url')).toHaveValue(shareUrl);
    await expect(page.getByText('公开实验已更新').last()).toBeVisible();
    await closeShareModal(page);
    await waitForSave(page, (s) => s.progress.customExperiments.some((e: any) => e.remoteId === remoteId && e.title === 'E2E 公开实验：修订版'));

    await visitor.goto('/#/gallery', { waitUntil: 'domcontentloaded' });
    await expect(visitor.getByTestId('gallery-status')).toHaveAttribute('data-online', 'true');
    await visitor.getByRole('tab', { name: /社区公开/ }).click();
    await visitor.getByTestId('gallery-search').fill('修订版');
    await expect(visitor.getByTestId(`gallery-item-${cardKey}`)).toContainText('E2E 公开实验：修订版');
    const apiUpdated = await visitor.request.get(apiUrl(`/api/experiments/${remoteId}`));
    expect((await apiUpdated.json()).experiment.title).toBe('E2E 公开实验：修订版');
    expect((await apiUpdated.json()).experiment.definitionVersion).toBe(2);

    await page.getByTestId('editor-withdraw').click();
    await page.getByRole('button', { name: '确认撤回' }).click();
    await expect(page.getByText(/已从实验广场撤回/).last()).toBeVisible();
    await waitForSave(page, (s) => s.progress.customExperiments.some((e: any) => e.id && e.title === 'E2E 公开实验：修订版' && !e.remoteId && !e.published));

    const apiGone = await visitor.request.get(apiUrl(`/api/experiments/${remoteId}`));
    expect(apiGone.status()).toBe(404);
    await visitor.goto(`/#/play?id=${remoteId}`, { waitUntil: 'domcontentloaded' });
    await expect(visitor.getByTestId('play-error')).toBeVisible();
    await expect(visitor.getByTestId('play-error-text')).toContainText(/不存在|已被|隐藏/);
  } finally {
    await creatorCtx.close();
    await visitorCtx.close();
  }
});

test('curated experiment can be run in the gallery and played offline through a share link', async ({ page }) => {
  await onboard(page, '广场测试员');
  await go(page, '/gallery');
  await page.getByTestId('run-curated:curated-predator').click();
  await expect(page).toHaveURL(/#\/play\?d=/);
  await expect(page.getByText('狐狸与兔子：会循环的生态').first()).toBeVisible();
  await expect(page.getByTestId('play-runner-run')).toBeVisible();
  await page.getByTestId('play-runner-run').click();
  await page.waitForTimeout(900);
  await expect(page.getByTestId('play-runner-pause')).toBeVisible();
  const text = await page.locator('body').innerText();
  expect(text).toMatch(/第 [1-9]\d* \/ \d+ 步/);
  await page.getByTestId('play-runner-pause').click();
  // Curated/link experiments can be favorited locally even without a backend publication.
  const fav = page.getByTestId('play-favorite');
  const before = await fav.getAttribute('aria-pressed');
  await fav.click();
  await expect(fav).toHaveAttribute('aria-pressed', before === 'true' ? 'false' : 'true');
});
