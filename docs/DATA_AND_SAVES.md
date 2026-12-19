# 存档与数据结构

本文档说明三块数据：浏览器本地存档、分享服务端 SQLite、以及分享链接的编码格式。所有格式对应当前代码版本（存档 `version: 1`、实验 Schema `version: 1`、服务端 `0001` 初始表结构）。

> **v2 兼容性说明（2026-12-20）**：v2 重构没有改变 `GameState` 结构、`localStorage` 键名或存档 `version`，上一版存档可直接读取，无需迁移。新增的全屏影院状态、View Transition 标记、现实撕裂快照、相位墙走廊、常驻星图都是运行时 UI 或固定地图数据（`PHASE_GATES` / `GRIDS`），不新增本地存档键。核心终端仍写入原来的 `reality.solved` 标志；`reality.clue.1..3`、`reality.enter`、`reality.visits` 的含义不变。

## 1. 数据放在哪里

| 数据 | 位置 | 是否离开设备 |
| --- | --- | --- |
| 研究存档（进度、日志、假设、草稿、收藏） | `localStorage` | 否 |
| 编辑器未保存内容的应急草稿 | `localStorage` | 否 |
| 网络沙盘拓扑 | `localStorage` | 否 |
| 管理员令牌 | `sessionStorage`（仅当前标签页） | 否 |
| 已发布实验、远程收藏、举报 | 服务端 SQLite | 是（仅主动发布 / 收藏 / 举报时） |
| 请求中的创作者 / 访问者标识 | 请求头 `x-creator-id` / `x-client-id` | 发送到分享服务（值为本机随机 `profile.id`） |
| 编辑令牌 | 发布响应返回一次；本机草稿保存一份，服务端只存哈希 | 发布时经 HTTP 传输 |
| 过场动画、引导面板开关、光路谜题当前朝向、当前页签 | 内存 / URL 查询参数（`?tab=`） | 否，不写入存档 |

### 1.1 localStorage / sessionStorage 键

| 键 | 存储 | 内容 |
| --- | --- | --- |
| `idea-lab-save-v1` | localStorage | 主存档：`JSON.stringify(GameState)` |
| `idea-lab-save-backup-v1` | localStorage | 上一次有效主存档的滚动备份 |
| `idea-lab-editor-autosave-v1` | localStorage | 工坊编辑器中“有未保存修改”时的当前草稿（`CustomExperiment`）；保存或离开时清除 |
| `idea-lab-topology-v1` | localStorage | 网络实验室沙盘拓扑（节点、链路、检查器配置、位置） |
| `idea-lab-admin-token` | sessionStorage | 审核台令牌，关闭标签页即清除 |

浏览器站点数据被清除时这些键都会消失，本地存档不可从服务器恢复。需要迁移请使用档案页的导出 / 导入。

新手引导、v2 影院 / 镜头转场、常驻星图、现实撕裂与相位墙走廊都没有新增本地存储键：引导步骤是对现有 `GameState` 的纯函数推导；影院播放、剧场幕名、撕裂快照与 View Transition 标记都是一次性内存状态（其中快照是切换瞬间的 `canvas.toDataURL` JPEG，不落盘）；光路谜题每次打开都从初始朝向开始，只有解开后点“读取相位一”才把 `reality.clue.1` 写入 `GameState.progress.flags`；相位走廊的开合写在 `src/pages/reality/map.ts` 的静态常量里，不随存档变化。数学 / 数据 / 网络实验室的当前页签由 URL 的 `?tab=` 决定（例如 `#/lab/math?tab=function`），不写入存档；直接打开 `#/lab/math` 仍回到默认“函数”页。

**排查 v2 时的一处提示**：如果手工改写 `localStorage` 后调用 `page.reload()`，旧页面会在 `pagehide` 时把内存中的旧 `GameState` 立即刷回，覆盖手改内容；自动化脚本应在首次加载前通过新上下文 / `storageState` / `addInitScript` 注入存档，或使用 `page.addInitScript`，不要依赖清空后立即 reload。

### 1.2 保存策略

- 每次 `GameState` 变化后约 320 ms 防抖写入主存档；`pagehide` 与页面隐藏时立即写入。
- 写入前读取现有主存档：只有当它是**合法 JSON** 时才复制到备用键；损坏的主存档绝不会覆盖备用档。
- 加载顺序：主存档 → 校验并归一化失败时尝试备用档（提示“主存档损坏，已从备用存档恢复”）→ 都无效时新建档案（保留浏览器中的旧原始数据，不主动删除）。
- `persistState` 捕获配额 / 隐私模式异常并返回 `false`；界面上的保存状态由存储结果驱动。
- 如果 `localStorage` 不可用（无痕 / 严格隐私模式），游戏仍能在内存中运行，但刷新会丢失进度。

## 2. 本地存档 `GameState`

```ts
interface GameState {
  version: 1;
  profile: {
    id: string;              // R-XXXXXXXX，随机生成；同时作为 x-creator-id / x-client-id
    name: string;            // 最多 16 字符
    createdAt: number;       // 毫秒时间戳
    lastSeenAt: number;
    onboarded: boolean;
    theme: 'system' | 'light' | 'dark';
    sound: boolean;
    reduceMotion: boolean;
  };
  progress: {
    act: number;             // 1–5
    introSeen: number;       // 已归档开场记录的最高幕
    outroSeen: number;
    flags: Record<string, boolean | number | string>; // 实验 / 剧情 / 结局标志
    evidence: string[];      // 证据 ID，必须在 EVIDENCE_BY_ID 中
    logs: ExperimentLog[];   // 最多 300 条
    hypotheses: Hypothesis[];// 最多 200 条
    endings: EndingId[];     // 已体验结局：coquestion | blank | archive
    ending: EndingId | null; // 当前大厅生效的结局
    xp: number;              // 0–100000
    xpAwards: string[];      // 已发经验键，最多 1500，避免重复发奖
    labsVisited: LabId[];    // math | data | network | cognition | reality | workshop
    customExperiments: CustomExperiment[]; // 最多 60
    favoriteIds: string[];   // 最多 120；键形如 curated:... / remote:... / local:... / link:...
  };
  counters: {
    experiments: number;     // 记录实验次数（成就用，不随日志裁剪而减少）
    hypotheses: number;
    creations: number;
    sharedRuns: number;
  };
}
```

`ExperimentLog`：`id`、`ts`（毫秒时间戳）、`lab`、`title`（最多 80 字）、`summary`（最多 500 字）、`params`（最多 20 项，键 30 字、字符串值 80 字）、`result`（最多 500 字）、`hypothesisId`（可选）。

`Hypothesis`：`id`、`createdAt`、`updatedAt`、`lab`、`question`（最多 240 字）、`prediction`（最多 300 字）、`status`（`open` / `supported` / `refuted` / `inconclusive`）、`note`（最多 600 字）、`logId`（可选）。

### 2.1 导出文件 `SaveFile`

导出文件名 `idea-lab-save-YYYY-MM-DD.json`，内容：

```json
{
  "app": "idea-lab",
  "kind": "save",
  "version": 1,
  "exportedAt": "2026-12-20T00:00:00.000Z",
  "state": { "version": 1, "profile": {}, "progress": {}, "counters": {} }
}
```

（以上为外层结构示意，省略了 `state` 内字段；实际导出包含完整的 `GameState`。）

**导入校验**：JSON 可解析 → `app === "idea-lab"` 且 `kind === "save"` → `normalizeState(raw.state)` 返回非空。任何一步失败都会拒绝导入并保留当前存档；成功则先要求用户确认“覆盖并导入”，之后整体替换当前状态并重置到“档案总览”标签页。

**归一化规则**（`normalizeState`，导入与加载共用）：

- 版本必须为 `1`；非对象直接拒绝。
- 未知字段丢弃；所有文本去掉控制字符并按上限截断；数字必须有限并夹到范围；布尔值类型不符时用默认值。
- 证据 ID 必须存在于 `EVIDENCE_BY_ID`，去重；结局 ID 必须属于三种结局；`ending` 不在 `endings` 中时会补入。
- `labsVisited` 仅保留六个合法实验室并去重；`flags` 最多 600 项，值只能是布尔、有限数字或最多 120 字符的字符串。
- 日志、假设、自定义实验逐项归一化，非法项直接剔除；自定义实验必须能通过当前 `validateExperiment` 且在 `publicExperiment` 投影后保存，不保留任意附加字段。
- `customExperiments` 中的 `remoteId` 需匹配 `^[A-Za-z0-9_-]{4,40}$`；`editToken` 最多 128 字符；`published` 缺失时等于是否存在 `remoteId`。
- `xpAwards` 最多 1500 项；`counters` 缺失时由日志 / 假设 / 草稿数量兜底。

> 注意：导出文件包含 `editToken`。它能更新 / 撤回你已发布的社区作品，请像密码一样保管导出的 JSON，不要发给不可信的人。服务端永远不会通过公开接口返回该令牌。

### 2.2 主要进度标志

| 类别 | 标志 | 触发条件 |
| --- | --- | --- |
| 数学 | `math.boot` | 记录一次函数观察 |
| 数学 | `math.chaos` / `math.window` | Logistic 显示正李雅普诺夫指数 / 找到周期窗口（如 `r≈3.83`） |
| 数学 | `math.derivative` | 连续求导 ≥ 3 阶 |
| 数学 | `math.sequence` / `math.recursion` | 记录数列观察 / 阶乘 N≥7 或斐波那契 N≥10 或汉诺塔 N≥4 |
| 数据 | `data.anomaly` | 档案差分任一题答对 |
| 数据 | `data.encode` | 进制 / 位翻转练习记录 |
| 数据 | `data.reconstruct` / `data.index` | 结构还原通过 / 索引追踪题答对 |
| 网络 | `network.fault`、`network.mission.1..3` | 故障场景验证通过 |
| 网络 | `network.trace` / `network.proxy` | 数据包 ≥ 3 跳 / 代理模式传输成功 |
| 认知 | `cognition.analysis`、`cognition.case.1..4` | 提交自洽论证 / 该样本通过 |
| 现实 | `reality.enter`、`reality.clue.1..3`、`reality.solved` | 首次进入 / 解开 α 光路谜题并读取相位一、取得相位二与三 / 核心终端解锁 |
| 结局 | `ending.coquestion` / `ending.blank` / `ending.archive` | 选择对应结局 |
| 成就 | `achievement.*`（由成就 ID 生成） | 成就解锁时写入，供界面展示与防重复提示 |

主线任务不直接信任 `act`，而是读取上表中的标志与 `labsVisited`、`endings` 等字段；导出 / 导入不会绕过任务检查。

## 3. 自定义实验 Schema

所有原创实验、发布到社区的定义、离线分享链接内的定义都使用同一结构 `ExperimentDef`。

```json
{
  "schema": "idea-lab-experiment",
  "version": 1,
  "id": "exp_local_xxx",
  "title": "标题",
  "summary": "简介",
  "instructions": "操作说明",
  "type": "dynamic",
  "author": "研究员",
  "tags": ["动力学"],
  "variables": [],
  "blocks": [],
  "settings": { "tickMs": 120, "maxTicks": 300, "autoPlay": false },
  "createdAt": "ISO 时间（可选）",
  "updatedAt": "ISO 时间（可选）"
}
```

（结构示例，不包含完整变量与模块；实际定义必须至少含 1 个变量与 1 个输出模块才能通过发布校验。）

### 3.1 变量 `VariableDef`

| 字段 | 类型 | 约束 |
| --- | --- | --- |
| `id` | string | `^[A-Za-z_][A-Za-z0-9_]{0,15}$`；不得与内置函数 / 常量重名；不得重复 |
| `label` | string | 1–20 字符；缺省用 `id` |
| `kind` | `'number' \| 'series'` | 序列变量只能是 `output` 角色 |
| `role` | `'state' \| 'input' \| 'output'` | `input` 会生成可实时拖动的滑块；`state` 参与每一步演化 |
| `initial` | number | 数值变量必填；须在 `[min, max]` 内；绝对值 ≤ 1,000,000 |
| `min`, `max` | number | `min < max`；绝对值 ≤ 1,000,000 |
| `step` | number | `> 0`，最小 1e-6 |
| `unit` | string? | 最多 8 字符 |

运行时，数值变量写入时会被夹到 `[min, max]`。

### 3.2 模块 `Block`

模块按数组顺序在每个 tick 依次执行；最多 40 个；每个模块有唯一 `id`。

| `type` | 字段 | 行为 |
| --- | --- | --- |
| `math` | `target`, `expression` | 计算表达式并写入目标数值变量 |
| `logic` | `left`, `op`（`>` `>=` `<` `<=` `==` `!=`）, `right`, `target`, `thenExpr`, `elseExpr` | 条件成立写 `thenExpr`，否则若 `elseExpr` 非空写它，否则保持原值 |
| `event` | `left`, `op`, `right`, `message`, `once` | 条件成立时追加事件提示；`once` 为真时仅触发一次；事件总数上限 80 |
| `data` | `target`（序列变量）, `op`（`push` / `accumulate` / `mean`）, `expression` | `push` 追加表达式值；`accumulate` 追加 `最新值 + 表达式值`；`mean` 把表达式结果取整为 1–50 的窗口，追加此前序列在该窗口内的均值 |
| `output` | `title`（最多 30 字）, `sources`（1–6 个已定义变量 / 序列）, `display`（`chart` / `readout`） | 定义预览与运行页的展示；发布校验要求至少一个输出模块 |

表达式可引用当前定义中的所有数值变量；也可引用序列变量名（取序列最新值，空序列取 0），以及内置常量（`pi`、`e`、`tau`、`phi` 等）与 27 个内置数学函数（见工坊“模块手册”）。

### 3.3 限制 `EXPERIMENT_LIMITS`

| 项 | 限制 |
| --- | --- |
| 标题 | 非空，最多 40 字符 |
| 简介 | 1–300 字符 |
| 操作说明 | 0–1500 字符 |
| 作者 | 0–24 字符（空则“匿名研究员”） |
| 标签 | 最多 6 个，每个最多 16 字符 |
| 变量 / 模块 | 最多 20 / 40 |
| 表达式长度 | 最多 120 字符 |
| `tickMs` | 60–1000 毫秒 |
| `maxTicks` | 20–500 步 |
| 单次运行事件 | 最多 80 条 |
| 序列长度 | 最多 501 点（超出时丢弃最旧值） |
| 数值范围 | 变量输入 ±1,000,000；运行结果必须有限（NaN / Infinity 抛出错误并停止） |
| 离线分享载荷 | Base64url JSON 最多 16,000 字符 |
| HTTP JSON 请求体 | 80 KB |

服务端 `validateExperimentServer` 独立执行同一套字段、类型、数量与模块引用校验，并额外进行内容审核；它**不运行**任何表达式或模块。

### 3.4 本地草稿附加字段 `CustomExperiment`

`CustomExperiment = ExperimentDef & { remoteId?, editToken?, shareUrl?, published?, localOnly? }`。这些字段只存在于本机存档；`publicExperiment()` 投影与所有上传 / 离线链接都只包含纯 `ExperimentDef`，不会带出编辑令牌或本机状态。

## 4. 服务端 SQLite

- 文件：`DB_PATH`（默认 `server/data/ideaLab.sqlite`）；`:memory:` 用于测试。
- 初始化：`PRAGMA foreign_keys = ON`；非内存库尝试 `PRAGMA journal_mode = WAL`（失败不致命）。
- 建表语句位于 `server/app.mjs` 的 `openDatabase`。

### 4.1 `experiments`

| 列 | 类型 | 说明 |
| --- | --- | --- |
| `id` | TEXT PK | `exp_` + 12 位字母数字（由 9 字节随机数的 base64url 片段去掉 `-`/`_` 得到，实际长度可能略短） |
| `creator_id` | TEXT | 发布者 `profile.id`；不通过 API 返回 |
| `edit_token_hash` | TEXT | 编辑令牌的 SHA-256 十六进制；不通过任何 API 返回 |
| `definition_json` | TEXT | 校验并写入服务端 id / 时间后的 `ExperimentDef` JSON |
| `title`, `summary`, `author`, `type`, `tags_json` | TEXT | 列表展示与搜索用的冗余列 |
| `definition_version` | INTEGER | 初始 1，每次更新 +1 |
| `status` | TEXT | `visible` / `hidden` / `removed`（`CHECK` 约束）；公开列表与按 ID 读取只允许 `visible` |
| `favorites`, `runs` | INTEGER | 计数缓存；收藏数由 `favorites` 表重新统计后写回，运行数原子 +1 |
| `created_at`, `updated_at` | TEXT | ISO 时间 |

### 4.2 `favorites`

`experiment_id`、`client_id`、`created_at`，主键 `(experiment_id, client_id)`，外键级联删除到 `experiments`。收藏接口按 `on` 布尔值插入或删除并返回最新计数。

### 4.3 `reports`

| 列 | 说明 |
| --- | --- |
| `id` | `rep_` + 随机字符，主键 |
| `experiment_id` | 被举报实验 ID（不设外键，作品被删除后保留记录） |
| `experiment_title` | 举报时的标题快照 |
| `reason` | 原因（界面提供五种预设，接口接受最多 40 字） |
| `detail` | 补充说明，最多 300 字 |
| `reporter` | 举报者 `profile.id`（`x-client-id`） |
| `status` | `open` / `resolved` |
| `created_at` | ISO 时间 |

唯一约束 `(experiment_id, reporter)`：同一访问者重复举报不增加计数。`idx_reports_experiment`、`idx_experiments_status` 为查询索引。注意 `reporter` 在管理列表中截断显示为前 8 位，但接口返回完整字符串，便于内部去重；它只是随机本机 ID，不包含账号信息。

### 4.4 状态转换

```text
发布 → visible
visible --(第 3 个不同访问者举报)--> hidden   （该作品所有 reports 置 resolved）
visible --(管理员 PATCH hidden/removed)--> hidden / removed（reports 置 resolved）
hidden  --(管理员 PATCH visible)--> visible（reports 重置为 open）
hidden / visible --(管理员 DELETE 或发布者撤回)--> 物理删除，同时删除该作品的 favorites 与 reports
```

注意：`removed` 状态可由管理员 PATCH 设置，但公开读取与列表照样排除；它仍保留在数据库中，直到管理员执行永久删除。

## 5. 分享 API 契约

基础路径 `/api`。除健康检查外均返回 JSON；错误统一 `{ "error": "中文说明" }` 并使用 4xx/5xx 状态码。所有实验 ID 需匹配 `^[A-Za-z0-9_-]{4,40}$`；`x-creator-id` / `x-client-id` 仅允许字母数字、`-`、`_`，长度 4–64。

| 方法 & 路径 | 身份 | 说明 |
| --- | --- | --- |
| `GET /api/health` | 无 | `{ ok: true, service: "idea-lab-api", admin: boolean, time }`；前端以此判定在线 / 离线 |
| `GET /api/experiments?sort=new\|popular&limit=&offset=` | 无 | 仅 `visible`；`limit` 1–60（默认 60），`offset` 0–100000；`new` 按创建时间倒序，`popular` 按收藏、运行、时间倒序 |
| `POST /api/experiments` | `x-creator-id` | 创建；请求体为 `ExperimentDef` 或 `{ experiment }`。成功 201 返回 `{ id, editToken, experiment }`（仅此一次返回令牌） |
| `GET /api/experiments/:id` | 无 | 仅 `visible`；返回 `{ experiment }`，非公开状态 404 |
| `PUT /api/experiments/:id` | `x-edit-token` | 更新定义与展示字段；版本 +1；返回 `{ ok, updatedAt, definitionVersion }` |
| `DELETE /api/experiments/:id` | `x-edit-token` | 撤回：删除实验、其收藏与举报；返回 `{ ok: true }` |
| `POST /api/experiments/:id/favorite` | `x-client-id` | 请求体 `{ on?: boolean }`（默认 `on: true`）；返回 `{ favorites, on }` |
| `POST /api/experiments/:id/run` | 无 | 运行计数 +1；返回 `{ ok: true, runs }` |
| `POST /api/experiments/:id/report` | `x-client-id` | 请求体 `{ reason, detail? }`；返回 `{ reports, hidden, duplicate?, alreadyHidden? }`；第 3 个不同举报者触发自动隐藏 |
| `GET /api/admin/experiments` | `x-admin-token` | 返回 `{ experiments, reports }`（最多 500 / 1000 条，含隐藏作品；不含编辑令牌 / 创作者 ID） |
| `PATCH /api/admin/experiments/:id` | `x-admin-token` | 请求体 `{ status: "visible" \| "hidden" \| "removed" }`；同步举报状态 |
| `DELETE /api/admin/experiments/:id` | `x-admin-token` | 永久删除实验及其收藏、举报 |

`RemoteExperiment`（列表与读取中的 `experiment` 对象）字段：`id`、`title`、`summary`、`author`、`type`、`tags`、`createdAt`、`updatedAt`、`favorites`、`runs`、`status`、`source: "remote"`、`definitionVersion`、`definition`（完整公开 `ExperimentDef`）。

### 5.1 校验、审核与错误码

- **服务端校验失败**：422（中文原因）；请求体不是有效 JSON：400；超过 80 KB：413；接口不存在：`/api` 下任何未知路径 404 JSON。
- **令牌**：编辑令牌为 32 字节随机数的 base64url；服务端存储 SHA-256，更新 / 撤回时对请求头令牌求 SHA-256 并用 `timingSafeEqual` 比较。管理员令牌同样以 SHA-256 + `timingSafeEqual` 比较；错误为 403（编辑）/ 401（管理员）。
- **审核台未启用**：`ADMIN_TOKEN` 为空或不足 8 字符时，所有 `/api/admin/*` 返回 503。
- **内容审核**（`moderateExperiment`）：标题、简介、作者、操作说明、标签、事件提示文本合并检查——包含 `http://`、`https://`、`www.` 或常见域名形式（`xxx.com` 等）会被拒绝；`BLOCKED_TERMS` 为一份小型中英文违规词表（危险行为、欺诈、成人内容等），命中即 422。该列表是首轮防线，不替代人工审核。
- **举报**：作品已隐藏时再次举报返回 `{ hidden: true, alreadyHidden: true }`；同一访问者重复举报返回 `duplicate: true`，不重复计数。自动隐藏阈值为 3。
- **限流**：见 [部署文档](DEPLOYMENT.md#8-安全与运维说明)。
- **CORS**：只有来源在 `CORS_ORIGINS` 中（或为 `*`）才返回 `Access-Control-Allow-Origin`；同源请求不受影响。
- **静态托管**：`dist/index.html` 存在时同源提供；`assets/` 缓存一年（immutable），其他文件 `no-cache`；非 API、接受 HTML 的 GET 返回 `index.html`；API 404 永不被 SPA 回退吞掉。

## 6. 分享链接

### 6.1 在线作品

```text
https://<host>/#/play?id=exp_XXXXXXXXXXXX
```

- 发布成功时由服务端保存定义；运行页每次加载都重新请求 `GET /api/experiments/:id`，因此发布者更新（版本 +1）后原链接展示新标题与新定义，撤回或隐藏后原链接立即显示错误页。
- 编辑令牌保存在发布者本机草稿 `editToken` 中；其他浏览器只能运行、收藏、举报，不能更新 / 撤回。
- 收藏键：`remote:<id>`。

### 6.2 离线 / 链接分享

```text
https://<host>/#/play?d=<base64url(JSON.stringify(publicExperiment(def)))>
```

- 编码流程：`publicExperiment` 投影 → `JSON.stringify` → UTF-8 → Base64url（`-`、`_`，去掉 `=`），载荷最多 16,000 字符。
- 解码流程：长度与字符集检查 → Base64url 解码 → UTF-8 解码 → JSON 解析 → 去除 `id` / 时间等元数据，按新草稿校验并生成可运行定义；任何失败显示错误页。
- 不依赖服务器，适合纯静态部署与聊天工具分享；链接本身可被任何拿到的人运行。已发出的离线链接无法远程撤回或更新。
- 收藏键：`link:<def.id>`（`def.id` 为链接载荷中的实验 ID）；本机作品在广场中的键为 `local:<def.id>`；官方策展键为 `curated:<slug>`（见 6.3）。

### 6.3 官方策展

三个内置实验随前端代码发布，不经过服务端，键为 `curated:curated-predator`、`curated:curated-threshold`、`curated:curated-smoother`。

## 7. 隐私与信任边界

- 研究进度、日志、假设、草稿、收藏列表、网络沙盘配置、管理员令牌只留在本机浏览器。
- 主动发布时上传：实验定义（含标题、署名、简介、说明、标签、变量与模块）及 `x-creator-id`（随机 `profile.id`）；不包含你的其他草稿、日志或存档。
- 主动收藏 / 举报时上传：`x-client-id`（同一个随机 `profile.id`）；举报还包括原因与补充说明。管理员能看到这些内容。
- 离线链接与静态链接不向任何服务器发送内容，但链接本身包含完整实验配置。
- 没有遥测、统计脚本、第三方字体、外部图片或广告 SDK；页面资源全部本地打包。
