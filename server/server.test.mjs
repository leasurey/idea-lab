// Integration tests for the IDEA LAB sharing API.
// Run with: npm run test:server
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createIdeaApp } from './app.mjs';

const ADMIN_TOKEN = 'test-admin-token-123';
const CREATOR = 'creator-test-0001';
const CLIENT_A = 'client-test-aaaa';
const CLIENT_B = 'client-test-bbbb';
const CLIENT_C = 'client-test-cccc';

const tempDist = fs.mkdtempSync(path.join(os.tmpdir(), 'idea-lab-dist-'));
fs.writeFileSync(path.join(tempDist, 'index.html'), '<!doctype html><title>IDEA LAB test</title><div id="root">ok</div>');

let main;
let mainBase;
let mainServer;
let noAdmin;
let noAdminBase;
let noAdminServer;

function makeExperiment(overrides = {}) {
  return {
    schema: 'idea-lab-experiment',
    version: 1,
    id: 'exp_test_0001',
    title: '阈值测试实验',
    summary: '一个用于服务端集成测试的声明式实验。',
    instructions: '运行并观察 x 的变化。',
    type: 'dynamic',
    author: '测试研究员',
    tags: ['测试', '阈值'],
    variables: [
      { id: 'x', label: '状态', kind: 'number', role: 'state', initial: 0.2, min: 0, max: 1, step: 0.01 },
      { id: 'rate', label: '速率', kind: 'number', role: 'input', initial: 0.5, min: 0, max: 2, step: 0.05 },
    ],
    blocks: [
      { id: 'b1', type: 'math', target: 'x', expression: 'x + rate * x * (1 - x)' },
      { id: 'b2', type: 'event', left: 'x', op: '>', right: '0.8', message: 'x 超过 0.8', once: true },
      { id: 'b3', type: 'output', title: '状态曲线', sources: ['x'], display: 'chart' },
    ],
    settings: { tickMs: 140, maxTicks: 200, autoPlay: false },
    ...overrides,
  };
}

async function start(options) {
  const instance = createIdeaApp(options);
  const server = await new Promise((resolve) => {
    const s = instance.app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const address = server.address();
  return { instance, server, base: `http://127.0.0.1:${address.port}` };
}

async function stop(ctx) {
  if (!ctx) return;
  await new Promise((resolve) => ctx.server.close(resolve));
  ctx.instance.close();
}

async function api(base, route, { method = 'GET', headers = {}, body, rawBody } = {}) {
  const finalHeaders = { Accept: 'application/json', ...headers };
  let payload;
  if (rawBody !== undefined) {
    payload = rawBody;
    finalHeaders['Content-Type'] = 'application/json';
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    finalHeaders['Content-Type'] = 'application/json';
  }
  const res = await fetch(base + route, { method, headers: finalHeaders, body: payload });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data, headers: res.headers };
}

before(async () => {
  main = await start({ dbPath: ':memory:', adminToken: ADMIN_TOKEN, distDir: tempDist, corsOrigins: '*' });
  mainBase = main.base;
  noAdmin = await start({ dbPath: ':memory:', adminToken: '', distDir: tempDist });
  noAdminBase = noAdmin.base;
});

after(async () => {
  await stop(main);
  await stop(noAdmin);
  try {
    fs.rmSync(tempDist, { recursive: true, force: true });
  } catch {
    /* ignore cleanup failure */
  }
});

test('health check and static frontend serving', async () => {
  const health = await api(mainBase, '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);
  assert.equal(health.data.service, 'idea-lab-api');
  assert.equal(health.data.admin, true);

  const noAdminHealth = await api(noAdminBase, '/api/health');
  assert.equal(noAdminHealth.data.admin, false);

  const root = await fetch(mainBase + '/');
  assert.equal(root.status, 200);
  assert.match(await root.text(), /IDEA LAB test/);

  const unknown = await api(mainBase, '/api/does-not-exist');
  assert.equal(unknown.status, 404);
  assert.ok(unknown.data.error);

  // CORS preflight for an allowed origin.
  const preflight = await fetch(mainBase + '/api/experiments', {
    method: 'OPTIONS',
    headers: { Origin: 'http://127.0.0.1:5173', 'Access-Control-Request-Method': 'POST' },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), 'http://127.0.0.1:5173');
});

test('malformed JSON and invalid experiments are rejected', async () => {
  const badJson = await api(mainBase, '/api/experiments', {
    method: 'POST',
    headers: { 'x-creator-id': CREATOR },
    rawBody: '{"experiment": {',
  });
  assert.equal(badJson.status, 400);
  assert.ok(badJson.data.error);

  const noCreator = await api(mainBase, '/api/experiments', { method: 'POST', body: { experiment: makeExperiment() } });
  assert.equal(noCreator.status, 400);

  // No output block.
  const noOutput = await api(mainBase, '/api/experiments', {
    method: 'POST',
    headers: { 'x-creator-id': CREATOR },
    body: { experiment: makeExperiment({ blocks: [{ id: 'b1', type: 'math', target: 'x', expression: 'x + 0.1' }] }) },
  });
  assert.equal(noOutput.status, 422);
  assert.match(noOutput.data.error, /输出模块/);

  // Expression references an unknown variable.
  const badExpr = await api(mainBase, '/api/experiments', {
    method: 'POST',
    headers: { 'x-creator-id': CREATOR },
    body: {
      experiment: makeExperiment({
        blocks: [
          { id: 'b1', type: 'math', target: 'x', expression: 'y + 1' },
          { id: 'b3', type: 'output', title: '状态', sources: ['x'], display: 'readout' },
        ],
      }),
    },
  });
  assert.equal(badExpr.status, 422);
  assert.match(badExpr.data.error, /y|未定义/);

  // Script-like expression is rejected by the character whitelist.
  const scriptExpr = await api(mainBase, '/api/experiments', {
    method: 'POST',
    headers: { 'x-creator-id': CREATOR },
    body: {
      experiment: makeExperiment({
        blocks: [
          { id: 'b1', type: 'math', target: 'x', expression: 'alert(1)' },
          { id: 'b3', type: 'output', title: '状态', sources: ['x'], display: 'readout' },
        ],
      }),
    },
  });
  assert.equal(scriptExpr.status, 422);

  // Keyword moderation and external URL blocking.
  const banned = await api(mainBase, '/api/experiments', {
    method: 'POST',
    headers: { 'x-creator-id': CREATOR },
    body: { experiment: makeExperiment({ title: '网络赌博模拟器' }) },
  });
  assert.equal(banned.status, 422);
  assert.match(banned.data.error, /违规|不适合/);

  const withUrl = await api(mainBase, '/api/experiments', {
    method: 'POST',
    headers: { 'x-creator-id': CREATOR },
    body: { experiment: makeExperiment({ instructions: '更多内容请访问 https://example.com' }) },
  });
  assert.equal(withUrl.status, 422);
  assert.match(withUrl.data.error, /链接/);

  // Oversized payload → 413.
  const huge = await api(mainBase, '/api/experiments', {
    method: 'POST',
    headers: { 'x-creator-id': CREATOR },
    body: { experiment: makeExperiment({ summary: 'x'.repeat(200_000) }) },
  });
  assert.equal(huge.status, 413);
});

test('publish, read, list, update with creator token, and delete', async () => {
  const created = await api(mainBase, '/api/experiments', {
    method: 'POST',
    headers: { 'x-creator-id': CREATOR },
    body: { experiment: makeExperiment({ title: '公开的阈值实验', tags: ['测试', '测试', '反馈'] }) },
  });
  assert.equal(created.status, 201);
  const { id, editToken, experiment } = created.data;
  assert.match(id, /^exp_/);
  assert.ok(typeof editToken === 'string' && editToken.length >= 30);
  assert.equal(experiment.title, '公开的阈值实验');
  assert.deepEqual(experiment.tags, ['测试', '反馈']);
  assert.equal(experiment.definition.id, id);
  assert.equal(experiment.status, 'visible');

  const fetched = await api(mainBase, `/api/experiments/${id}`);
  assert.equal(fetched.status, 200);
  assert.equal(fetched.data.experiment.definition.title, '公开的阈值实验');
  assert.equal(fetched.data.experiment.definitionVersion, 1);

  const list = await api(mainBase, '/api/experiments?limit=10');
  assert.equal(list.status, 200);
  assert.ok(list.data.experiments.some((e) => e.id === id));

  const wrongUpdate = await api(mainBase, `/api/experiments/${id}`, {
    method: 'PUT',
    headers: { 'x-edit-token': 'wrong-token' },
    body: { experiment: makeExperiment({ title: '篡改标题' }) },
  });
  assert.equal(wrongUpdate.status, 403);

  const updated = await api(mainBase, `/api/experiments/${id}`, {
    method: 'PUT',
    headers: { 'x-edit-token': editToken },
    body: { experiment: makeExperiment({ title: '更新后的阈值实验', summary: '已更新简介，仍然描述一个安全可运行的规则实验。' }) },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.ok, true);
  assert.equal(updated.data.definitionVersion, 2);

  const fetchedAgain = await api(mainBase, `/api/experiments/${id}`);
  assert.equal(fetchedAgain.data.experiment.title, '更新后的阈值实验');
  assert.equal(fetchedAgain.data.experiment.definitionVersion, 2);

  const wrongDelete = await api(mainBase, `/api/experiments/${id}`, { method: 'DELETE', headers: { 'x-edit-token': 'nope' } });
  assert.equal(wrongDelete.status, 403);
  const removed = await api(mainBase, `/api/experiments/${id}`, { method: 'DELETE', headers: { 'x-edit-token': editToken } });
  assert.equal(removed.status, 200);
  const afterDelete = await api(mainBase, `/api/experiments/${id}`);
  assert.equal(afterDelete.status, 404);
});

test('favorites are idempotent per visitor and run counter increments', async () => {
  const created = await api(mainBase, '/api/experiments', {
    method: 'POST',
    headers: { 'x-creator-id': CREATOR },
    body: { experiment: makeExperiment({ title: '收藏与运行测试' }) },
  });
  const { id } = created.data;

  const missingClient = await api(mainBase, `/api/experiments/${id}/favorite`, { method: 'POST', body: { on: true } });
  assert.equal(missingClient.status, 400);

  const favA = await api(mainBase, `/api/experiments/${id}/favorite`, { method: 'POST', headers: { 'x-client-id': CLIENT_A }, body: { on: true } });
  assert.equal(favA.status, 200);
  assert.deepEqual({ favorites: favA.data.favorites, on: favA.data.on }, { favorites: 1, on: true });

  const favAAgain = await api(mainBase, `/api/experiments/${id}/favorite`, { method: 'POST', headers: { 'x-client-id': CLIENT_A }, body: { on: true } });
  assert.equal(favAAgain.data.favorites, 1);

  const favB = await api(mainBase, `/api/experiments/${id}/favorite`, { method: 'POST', headers: { 'x-client-id': CLIENT_B }, body: { on: true } });
  assert.equal(favB.data.favorites, 2);

  const unfavA = await api(mainBase, `/api/experiments/${id}/favorite`, { method: 'POST', headers: { 'x-client-id': CLIENT_A }, body: { on: false } });
  assert.deepEqual({ favorites: unfavA.data.favorites, on: unfavA.data.on }, { favorites: 1, on: false });

  const run1 = await api(mainBase, `/api/experiments/${id}/run`, { method: 'POST' });
  assert.equal(run1.status, 200);
  assert.equal(run1.data.runs, 1);
  const run2 = await api(mainBase, `/api/experiments/${id}/run`, { method: 'POST' });
  assert.equal(run2.data.runs, 2);

  const popular = await api(mainBase, '/api/experiments?sort=popular');
  const item = popular.data.experiments.find((e) => e.id === id);
  assert.ok(item);
  assert.equal(item.favorites, 1);
  assert.equal(item.runs, 2);
});

test('reports auto-hide at three distinct reporters; admin can review, restore, and remove', async () => {
  const created = await api(mainBase, '/api/experiments', {
    method: 'POST',
    headers: { 'x-creator-id': CREATOR },
    body: { experiment: makeExperiment({ title: '需要审核的实验' }) },
  });
  const { id, editToken } = created.data;

  const rA = await api(mainBase, `/api/experiments/${id}/report`, {
    method: 'POST',
    headers: { 'x-client-id': CLIENT_A },
    body: { reason: '不当内容', detail: '测试举报 A' },
  });
  assert.deepEqual({ reports: rA.data.reports, hidden: rA.data.hidden }, { reports: 1, hidden: false });

  const rADup = await api(mainBase, `/api/experiments/${id}/report`, {
    method: 'POST',
    headers: { 'x-client-id': CLIENT_A },
    body: { reason: '其他', detail: '重复举报' },
  });
  assert.equal(rADup.data.reports, 1);
  assert.equal(rADup.data.hidden, false);

  const rB = await api(mainBase, `/api/experiments/${id}/report`, {
    method: 'POST',
    headers: { 'x-client-id': CLIENT_B },
    body: { reason: '恶意或误导性内容', detail: '测试举报 B' },
  });
  assert.equal(rB.data.reports, 2);
  assert.equal(rB.data.hidden, false);

  const rC = await api(mainBase, `/api/experiments/${id}/report`, {
    method: 'POST',
    headers: { 'x-client-id': CLIENT_C },
    body: { reason: '抄袭或冒用', detail: '测试举报 C' },
  });
  assert.deepEqual({ reports: rC.data.reports, hidden: rC.data.hidden }, { reports: 3, hidden: true });

  // Hidden experiments disappear from public read and list.
  const publicAfterHide = await api(mainBase, `/api/experiments/${id}`);
  assert.equal(publicAfterHide.status, 404);
  const publicList = await api(mainBase, '/api/experiments?limit=60');
  assert.ok(!publicList.data.experiments.some((e) => e.id === id));

  // Creator cannot restore visibility by editing a hidden experiment.
  const editHidden = await api(mainBase, `/api/experiments/${id}`, {
    method: 'PUT',
    headers: { 'x-edit-token': editToken },
    body: { experiment: makeExperiment({ title: '隐藏后改名也不会恢复显示' }) },
  });
  assert.equal(editHidden.status, 200);
  assert.equal((await api(mainBase, `/api/experiments/${id}`)).status, 404);

  // Admin auth checks.
  const noToken = await api(mainBase, '/api/admin/experiments');
  assert.equal(noToken.status, 401);
  const wrongToken = await api(mainBase, '/api/admin/experiments', { headers: { 'x-admin-token': 'wrong-admin-token' } });
  assert.equal(wrongToken.status, 401);

  const adminList = await api(mainBase, '/api/admin/experiments', { headers: { 'x-admin-token': ADMIN_TOKEN } });
  assert.equal(adminList.status, 200);
  const listed = adminList.data.experiments.find((e) => e.id === id);
  assert.ok(listed);
  assert.equal(listed.status, 'hidden');
  const reports = adminList.data.reports.filter((r) => r.experimentId === id);
  assert.equal(reports.length, 3);
  assert.ok(reports.every((r) => r.experimentTitle === '需要审核的实验' || r.experimentTitle === '隐藏后改名也不会恢复显示'));
  assert.ok(reports.some((r) => r.detail === '测试举报 A'));

  const invalidPatch = await api(mainBase, `/api/admin/experiments/${id}`, {
    method: 'PATCH',
    headers: { 'x-admin-token': ADMIN_TOKEN },
    body: { status: 'banana' },
  });
  assert.equal(invalidPatch.status, 400);

  const restore = await api(mainBase, `/api/admin/experiments/${id}`, {
    method: 'PATCH',
    headers: { 'x-admin-token': ADMIN_TOKEN },
    body: { status: 'visible' },
  });
  assert.equal(restore.status, 200);
  const publicRestored = await api(mainBase, `/api/experiments/${id}`);
  assert.equal(publicRestored.status, 200);
  assert.equal(publicRestored.data.experiment.title, '隐藏后改名也不会恢复显示');

  const hide = await api(mainBase, `/api/admin/experiments/${id}`, {
    method: 'PATCH',
    headers: { 'x-admin-token': ADMIN_TOKEN },
    body: { status: 'hidden' },
  });
  assert.equal(hide.status, 200);
  assert.equal((await api(mainBase, `/api/experiments/${id}`)).status, 404);

  const adminDelete = await api(mainBase, `/api/admin/experiments/${id}`, {
    method: 'DELETE',
    headers: { 'x-admin-token': ADMIN_TOKEN },
  });
  assert.equal(adminDelete.status, 200);
  assert.equal((await api(mainBase, `/api/experiments/${id}`)).status, 404);

  const adminListAfter = await api(mainBase, '/api/admin/experiments', { headers: { 'x-admin-token': ADMIN_TOKEN } });
  assert.ok(!adminListAfter.data.experiments.some((e) => e.id === id));
  assert.ok(!adminListAfter.data.reports.some((r) => r.experimentId === id));
});

test('admin endpoints are safely disabled without a configured token', async () => {
  const res = await api(noAdminBase, '/api/admin/experiments', { headers: { 'x-admin-token': 'anything' } });
  assert.equal(res.status, 503);
  assert.match(res.data.error, /ADMIN_TOKEN|未启用/);
});

test('creator edit token is required and never exposed by public/admin reads', async () => {
  const created = await api(mainBase, '/api/experiments', {
    method: 'POST',
    headers: { 'x-creator-id': CREATOR },
    body: { experiment: makeExperiment({ title: '凭据隐私检查' }) },
  });
  const { id, editToken } = created.data;
  const fetched = await api(mainBase, `/api/experiments/${id}`);
  const admin = await api(mainBase, '/api/admin/experiments', { headers: { 'x-admin-token': ADMIN_TOKEN } });
  const serialized = JSON.stringify({ fetched: fetched.data, admin: admin.data });
  assert.ok(!serialized.includes(editToken));
  assert.ok(!serialized.includes('edit_token_hash'));
  assert.ok(!serialized.includes('editToken'));
  // Clean up.
  const del = await api(mainBase, `/api/experiments/${id}`, { method: 'DELETE', headers: { 'x-edit-token': editToken } });
  assert.equal(del.status, 200);
});
