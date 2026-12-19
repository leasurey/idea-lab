# 测试报告

测试日期：**2026-12-20**（Asia/Shanghai）
环境：Windows 10 x64（10.0.19045）· PowerShell · Node **v24.21.0** · npm 11.19.0 · 浏览器：系统安装的 Microsoft Edge（Playwright 通过 `executablePath` 使用）

## 1. 最终结果总览（v2 重构，2026-12-20）

本次 v2 重构在本地按以下顺序重新验证。完整端到端终端输出保存在 `bohr/qa/test-run-v2.log`，v2 视觉巡检日志在 `bohr/qa/v2-tour.log`，单元 / 服务 / 类型检查摘要在 `bohr/qa/verify-v2-unit-server.log`。

| 层级 | 命令 | 结果 | 备注 |
| --- | --- | --- | --- |
| TypeScript 类型检查 | `npm run typecheck` / `npm run build` | 通过 | 最终构建模块 2306 个，9.12 s |
| 单元 / 引擎测试 | `npm test` | **9 个文件，62 项全部通过** | 5.26 s；新增 `reality-phase.test.ts` 4 项 |
| 服务集成测试 | `npm run test:server` | **7 项全部通过** | 0.53 s，内存 SQLite，真实 HTTP 监听 |
| 生产构建 | `npm run build` | 通过 | `dist/index.html` 0.96 kB；CSS 245.66 kB（gzip 46.01 kB）；JS 789.36 kB（gzip 255.44 kB），单包急加载 |
| 端到端测试（全量） | `npx playwright test` | **16 项全部通过** | 9.6 min，单 worker，16 个用例；含完整主线与相位走廊 |
| 移动端回归（CSS 微调后） | `npx playwright test tests/e2e/mobile.spec.ts` | **3 项全部通过** | 52.0 s；竖屏、横屏、平板均通过 |
| v2 视觉巡检 | `node bohr/qa/v2-tour.mjs` | 31 张截图 + 1 张补拍，0 个页面 / 控制台错误，`OVERFLOW []` | 针对 8788 预览服务；含桌面深 / 浅、影院、结局、相位墙走廊、现实撕裂、手机影院与现实区 |
| View Transition 实测 | 临时 Playwright 探针（已删除） | 通过 | 点击站内链接后 `html.dataset.vt='active'`，`getAnimations()` 同时包含 `::view-transition-old(root)` / `::view-transition-new(root)` 的 `vtOld` / `vtNew` 动画；约 0.9 s 后转为 `settled` |
| 现实撕裂实测 | 临时 Playwright 探针（已删除） | DOM 与截图均确认 | 切换后 `.reality-rift` 挂载，`--snap` 为旧画面 JPEG data URL；冻结到 360 ms 时旧帧 `translateX(-558.9px)` 仍在左侧，裂缝与 `β PHASE TEAR` 标签可见 |
| v2 公网静态站部署 | `git push origin main` → `gh run watch 50541701394` | 成功 | 推送 `c293430`（连同此前 `84f36be`）；build 25 s / deploy 10 s；有 Node 20 action 弃用警告，不阻断 |
| v2 线上资源核对 | `Invoke-WebRequest` | 通过 | 首页 900 字节；入口 `assets/index-DNz3n7-C.js` 200（789,359 字节）、样式 `assets/index-COZTIQDt.css` 200（245,656 字节）、`art/atrium.jpg` 200（325,821 字节），与本地 v2 构建一致 |
| v2 线上浏览器烟测 | `node bohr/qa/live-check.mjs` | `ok: true` | 接入、六间实验室链接可见、广场离线、官方策展运行、离线发布链接生成（3,176 字符）与回放正常；唯一控制台错误为静态站预期的 `/api/health` 404；截图更新 `bohr/qa/final/live-pages.png`（05:27） |

> 端到端测试默认直接对当前 `dist/` 与 8790 端口的临时内存 API 运行；`npm run test:e2e` 会先构建。`playwright.config.ts` 默认先寻找 `E2E_BROWSER_PATH`、系统 Edge、系统 Chrome；都没有时需安装 Playwright 浏览器（`npx playwright install chromium`）。

**关于测试顺序的说明**：全量 16 项端到端通过后，只调整了手机端实验室头部与方形现实区画布的 CSS，并重新构建、单独重跑 `mobile.spec.ts`（3 项通过）与手机视觉巡检；没有改动任何业务逻辑。此前最终 62 项单元测试与 7 项服务测试均基于同一份逻辑代码。

## 2. 单元与引擎测试（Vitest）

`vitest.config.ts` 只收集 `tests/**/*.test.ts`（不含 `tests/e2e`），纯 Node 环境，无浏览器依赖。

| 文件 | 数量 | 覆盖内容 |
| --- | --- | --- |
| `tests/math.test.ts` | 8 | 表达式求值（隐式乘法、常量、函数）；拒绝代码样输入与未知函数；多项式 / 复合函数求导；高阶导数、代入、化简与数值校验；极限探测（有限、无穷、未定义）；数列分类（收敛、发散、周期、非法）；阶乘 / 斐波那契 / 汉诺塔轨迹；Logistic 稳定、周期与混沌区间 |
| `tests/data.test.ts` | 6 | A-17 被覆盖字节与旧温度 21.5；B-03 2 字节前缀与对齐；对齐统计、十六进制 / 二进制 / Base64 编码；16 字节 LAB1 结构通过校验；大端整数 / ASCII 往返；IDX-01 数组逐步操作到达答案 |
| `tests/network.test.ts` | 6 | IPv4 转换与子网判断；配置解析与行错误；DNS + 端口直连；关闭端口与未知主机失败原因；代理路径；三个任务修复前失败、修复后成功 |
| `tests/creator.test.ts` | 8 | 全部策展实验与模板通过校验；拒绝缺输出、未知变量、危险表达式、越界设置；清洗不可信字段、标签去重、重复变量；三类空白模板可用；比较运算；捕食者—猎物模板运行与历史；实时输入夹取、序列上限与最大步数停止；阈值模板逻辑与事件 |
| `tests/storage-share.test.ts` | 10 | 存档构建与无损解析；拒绝非存档与不支持版本；归一化恶意 / 损坏数据；保留合法草稿的远程元数据；主存档写入与滚动备份；主档损坏时从备用恢复；无存档时新建；离线链接往返并剥离私有发布字段；拒绝畸形 / 篡改 / 超长载荷；远程 ID 与离线链接 URL 构造 |
| `tests/story.test.ts` | 10 | 五幕顺序、每幕开场至少 12 句且第 1–4 幕结幕至少 10 句、五位说话人齐全（v2 实际开场 16–19 句、第四幕结幕 25 句）；六间实验室无门槛开放；各幕标志条件；第五幕无必修任务并以三选一结束；三种结局各有至少 10 句后日谈与白话一句话说明（v2 实际各 14–15 句）；18 份证据 ID 唯一且标志可解析；成就由真实状态驱动且不锁实验室；等级单调且不锁任何功能 |
| `tests/guide.test.ts` | 6 | 新手引导的每一步：第一幕“画曲线 → 探索第二间实验室 → 交卷”；第二幕三个任务页签直达链接与交卷；第三幕三个任务；第四幕光路谜题 → 三现实线索 → 走廊换道提示（Shift / 跃迁）→ 7-4-9 终端 → 交卷；第五幕做出选择及通关后的自由游玩建议；所有步骤都有非空白话说明、标签与合法站内路由 |
| `tests/reality-light.test.ts` | 4 | α 观测室光路谜题：初始状态未解开、正确解恰好一条光路（发射器 → A → B → C → 列 3 镜片）；8 种镜子朝向组合中仅 1 种解开；任点一面镜子都不够；同一对角线反射两次回到原方向，并核对基本反射映射 |
| `tests/reality-phase.test.ts` | 4 | 相位墙走廊：两行四列被墙封成专用通道；每个相位门与 α/β/γ 网格的 `.`/`x` 一致；单一现实（含 α）都无法从入口穿到核心室；状态空间搜索确认从 γ 出发至少两次切换（γ → β → γ），路径由下道换到上道且每次切换都落在两个现实都可站的格子；观测室通往核心室的旧门在三种现实中全部封死 |

## 3. 服务端集成测试（`server/server.test.mjs`）

使用 Node 内置测试运行器，在随机端口启动真实的 Express 应用与临时 / 内存 SQLite，通过 `fetch` 发请求。

| # | 测试 | 验证点 |
| --- | --- | --- |
| 1 | health check and static frontend serving | `/api/health` 结构；静态 `dist` 首页与资源；CORS 头 |
| 2 | malformed JSON and invalid experiments are rejected | 畸形 JSON 400、非法实验 422、超限字段 |
| 3 | publish, read, list, update with creator token, and delete | 发布 201 与编辑令牌；读取 / 列表；错误令牌 403；更新后版本 +1；删除后 404 |
| 4 | favorites are idempotent per visitor and run counter increments | 同一访问者收藏幂等、取消收藏、计数一致；运行计数 +1 |
| 5 | reports auto-hide at three distinct reporters; admin can review, restore, and remove | 3 个不同 `x-client-id` 触发隐藏；重复举报不计数；管理员列表、恢复、永久删除；恢复后重新可读 |
| 6 | admin endpoints are safely disabled without a configured token | 未配置 / 过短令牌时管理接口 503 |
| 7 | creator edit token is required and never exposed by public/admin reads | 公开读取、列表、管理列表中都不出现编辑令牌或哈希；无令牌不能修改 |

构建产物存在时测试静态托管；没有 `dist` 时服务返回说明文本，相关静态断言在测试中做了兼容处理（本次运行有 `dist`）。

## 4. 端到端测试（Playwright，16 项）

配置：`playwright.config.ts` 在 8790 端口自动启动 `node server/index.mjs`（`DB_PATH=:memory:`、`ADMIN_TOKEN=e2e-admin-token-123`、`HOST=127.0.0.1`），单 worker 顺序执行；失败截图保存到 `bohr/qa/test-results/`；trace 仅首次重试开启（当前 `retries: 0`，因此默认不记录 trace 以保持 canvas 测试速度）。

| 文件 | 项 | 场景与关键断言（v2 实际运行） | 用时（v2 全量 `npx playwright test`） |
| --- | --- | --- | --- |
| `core.spec.ts` | 1 | 两步接入（v2 邀请页 → 接入完成）；六间实验室从开始即全部可见可进入；大厅显示欢迎语；实验室访问记录 | 20.6 s |
| | 2 | 跳过开场对白；提交记录按钮在任务未完成时禁用并提示“还有 2 项研究任务”；任务文案存在 | 24.0 s |
| | 3 | 主题 跟随系统 → 浅色 → 刷新后保持 → 深色；数学实验记录后刷新仍在；导出 JSON（校验文件名、`app`、`kind`、姓名与标志）；修改导出内容后经粘贴框导入并确认，显示新姓名与 `Lv.2 助理研究员`；导入后自动回到档案总览；非法存档被拒绝且不覆盖现有状态 | 32.9 s |
| | 4 | 假设板：创建假设（问题 + 预测）；关联最新实验日志；标记“得到支持”并触发成就“猜想与检验”；刷新后重新打开面板，假设内容、关联日志与已支持状态仍在 | 20.3 s |
| `guide.spec.ts` | 1 | 新手引导全流程：大厅卡片显示“先画一条曲线”→“引路”助手更新 → 一键直达 `#/lab/math?tab=function` → 记录函数观察 → 助手自动更新为继续探索 → 一键进入现实区 → 助手更新为可以提交 → 进入主线并提交第一幕 → 第二幕助手显示“找出被改掉的温度（21.5）”→ 一键直达 `#/lab/data?tab=archive` 且“档案差分”页签选中；校验 `act=2` 与访问过的实验室列表 | 26.6 s |
| `labs.spec.ts` | 1 | 数学：函数记录；三阶符号求导（含 `derivative` 输出）；Logistic `r=3.9` 显示混沌并记录 | 22.0 s |
| | 2 | 数据：A-17 输入 `21.5` 通过；IDX-01 输入 `12` 通过 | 18.1 s |
| | 3 | 网络：通过真实拓扑检查器修复 3 个故障任务（DNS、r1 静态路由、代理上游），逐一验证成功并写入日志 / 标志 | 29.9 s |
| | 4 | 认知：不一致报告被拒绝并给出反馈；改选为自洽组合后通过 | 18.3 s |
| | 5 | 平行现实区：用 `walkTo` 键盘闭环真实行走，α 观测镜打开光路谜题（先点“提示”断言只高亮一面错镜）并用真实点击点亮镜片；β 档案柜、γ 残留终端；**相位走廊**：γ 从入口走到底部 (11.5,9.5) 时出现 `reality-gate-hint`，按 `Shift` 切 β，走到 (12.5,9.5) 再折上 (12.5,8.5)，点 `reality-jump` 切回 γ，从 (13.5,8.5) 进入核心室；终端输入 `7-4-9` 解锁揭示面板；检查 `reality.clue.1..3`、`reality.solved` | 1.4 min |
| `mobile.spec.ts` | 1 | 390×844 竖屏触控视口：接入；底部五栏导航（桌面侧栏隐藏）；沿底部导航进入主线并跳过对话；9 个路由逐一检查无横向溢出；按住触屏 D-pad 从“前厅”进入“档案廊”；切换 β 再回 α | 15.5 s |
| | 2 | 844×390 手机横屏：底部导航、侧栏隐藏；大厅 / 数学 / 现实区 / 工坊 / 档案无横向溢出；现实区 D-pad 与互动按钮可见，可切换 γ | 8.6 s |
| | 3 | 820×1180 平板竖屏（触控）：底部导航；8 个路由无横向溢出；`tap()` 工坊模板后编辑器标题与发布按钮可见且无溢出 | 16.9 s |
| `sharing.spec.ts` | 1 | 两个独立浏览器上下文：创作者选模板、改名、发布并捕获 `#/play?id=exp_...`；访客接入后打开广场（在线状态）、社区公开卡片、收藏、运行、举报；管理员用令牌登录，隐藏（API 404）→ 恢复（API 200）；创作者修改标题并更新（同一链接、版本 2），访客广场搜索到新标题；创作者撤回，API 404，原链接显示错误页 | 55.0 s |
| | 2 | 官方策展可从广场进入离线链接 `#/play?d=...`，运行后步数递增、可暂停、可收藏 | 11.6 s |
| `story-full.spec.ts` | 1 | 真实实验串联完整主线：第一幕数学函数 + 访问第二个实验室 → 第二幕 A-17、Logistic、网络故障 1 → 第三幕结构还原 7 字段、认知自洽报告、网络多跳 → 第四幕光路谜题（含提示）+ 三现实探索 + 新相位走廊 + `749` → 第五幕三种结局卡片；全屏影院中跳过结幕与下一幕开场（v2 改用 `createPortal` 全屏舞台）；选择“共同提问”并确认；重新抉择后“已体验”保留；再选“留白”；核验 `ending`、`endings`、证据数量与大厅结局状态语 | 2.8 min |

任务封装位于 `tests/e2e/labTasks.ts`（含 `solveLightPuzzle`、`doRealitySolution` 等），通用操作位于 `tests/e2e/helpers.ts`（接入、路由、存档读取、等待标志、按住按键、`walkTo` 基于遥测的闭环移动、关闭分享弹窗等）。

**稳定性处理记录**：一次全量运行中，现实区用例在从观测室返回的走廊门洞处卡住（`walkTo(4.5, 3.6) did not converge; last position (10.29, 3.73)`）。原因是测试驱动目标的 y 坐标贴近 1 格宽门洞的碰撞边界，角色被墙边挡住后仍持续按水平方向键。产品地图与碰撞未改动；测试改为沿走廊中线 `y = 3.5` 行走、默认容差从 0.14 收紧到 0.12，并在 `walkTo` 中增加“本轮位移 < 0.02 时沿垂直方向脱困”的逻辑。加入 α 光路谜题后，`solveLightPuzzle` 先校验初始 `data-solved=false`，逐面点击镜子并核对朝向，再等待 `light-puzzle[data-solved=true]` 后点“读取相位一”；`labs.spec.ts` 现实区用例与 `story-full.spec.ts` 全流程均已通过。

## 5. 视觉与响应式巡检

### 5.1 v2 重构巡检（2026-12-20，当前版本）

脚本：`bohr/qa/v2-tour.mjs`，针对 `http://127.0.0.1:8788/` 的 `vite preview`（当前 `dist/`）。每次接入都使用独立浏览器上下文，避免 `localStorage.clear()` 后 `pagehide` 把旧内存档回写。输出目录 `bohr/qa/v2/`，共 32 张，其中脚本生成 31 张：

- 桌面 1440×1000 深色：接入邀请页、接入完成页、大厅首屏 / 整页、点击数学门瞬间、数学页、主线开场 / 影院字幕、回看抽屉、主线任务页、第五幕结局选择（通过 `storageState` 注入存档，真实渲染）、结局归档镜头（冻结动画帧）与结局结果、α 现实、γ 相位墙走廊（含画布裁切）、Shift 撕裂瞬间（含裁切）、切换后的 β、β 走廊上道。
- 桌面 1440×1000 浅色：邀请页、大厅首屏 / 整页、影院字幕。
- 手机 390×844 深色：邀请页、接入完成、大厅首屏 / 整页、影院字幕、现实区首屏（紧凑实验室头部 + 1:1 方形画布）、γ 现实、滚动到画布后的现实区（手机补拍）。
- 结果：`OVERFLOW []`、`ERRORS []`，页面异常与控制台错误均为 0；脚本日志 `bohr/qa/v2-tour.log`。
- 人工复查确认：v2 大厅轨道入口在深 / 浅色下都清晰；主线影院使用 `createPortal` 全屏呈现，系统徽记为“系”而不再是命令符号；结局选择页以第五幕场景图为横幅；现实撕裂在 360 ms 冻结帧上可见左侧旧画面斜切片、亮色裂缝与 `β PHASE TEAR` 标签；手机端实验室头部收紧后，现实区 354×354 的方形画布完整落在 844px 首屏内，`跃迁` 按钮位于“互动”上方且不重叠，D-pad、标签与按钮均未溢出。
- 构建与 View Transition 探针结果见第 1 节。`05-gate-transition-mid.png` 因无头截图延迟未能稳定停在虹膜中间帧，因此转场是否运行以 `getAnimations()` 的 `vtOld` / `vtNew` 记录为准，不把这张图当作转场证据。

### 5.2 上一版视觉巡检（`0fc8801`，历史记录，已被 v2 取代）

脚本：`bohr/qa/final-tour.mjs`（**需让 `QA_BASE` 指向本地生产服务 `http://127.0.0.1:8787/` 并先启动 `PORT=8787 DB_PATH=:memory: node server/index.mjs`**；自动监听 `pageerror` 与 `console.error`）。输出目录：`bohr/qa/final/`，共 26 张：

- 桌面 1440×1000 深色：大厅、主线任务、数学（函数 / 混沌 / 数列）、数据结构还原、网络故障排查、平行现实区、工坊编辑器、工坊运行中、实验广场、运行页、档案页（整页）。
- 桌面 1440×1000 浅色：大厅、数学、平行现实区、工坊（阈值模板）、实验广场。
- 移动 390×844 深色：大厅、主线、平行现实区静止 / D-pad 移动后、工坊模板页、工坊编辑器、实验广场、档案页。

运行结果：0 个页面错误、0 个控制台错误。已人工查看的关键截图确认：

- 深色与浅色主题下卡片、表单、图表、按钮对比度正常；平行现实区地图在浅色主题保持深色场景，文字面板随主题切换。
- 移动端大厅、现实区、工坊编辑器、广场底部导航与安全区正常；移动端端到端测试同时断言 9 个主要路由无横向滚动。
- 平行现实区在桌面端增加了紧凑标题规则，地图主体在 1000px 高度视口内基本完整可见。
- 修复了工坊变量表角色选项文字被截断的问题（“实时输入（可拖动）”改为“实时输入”）。

巡检截图为真实运行截图，保存在仓库 `bohr/qa/final/` 供复查；不参与构建。本次刷新后已复查大厅（含“不知道从哪开始？”卡片）、主线任务页、数据考古室（含“说人话”与彩色字段拼图）、数学混沌、平行现实区等截图；端到端测试同时确认手机竖屏、横屏与平板所有主要路由无横向滚动。

### 5.3 上一版新手体验巡检（`bohr/qa/polish-tour.mjs`，历史记录）

脚本使用 Edge headless 对 8788 预览服务执行，输出 20 张截图到 `bohr/qa/polish/`，并检查每个主要页面 `scrollWidth <= innerWidth + 2`：

- 桌面深色：接入面板、接入完成、带引导卡片的大厅（整页）、顶栏“不会点？”面板、跃迁过场卡、数学混沌页（含“说人话”）、字段拼图半成品与完成态、平行现实区、光路谜题初始 / 解开、相位一对话框、β 相位切换、主线对话页。
- 桌面浅色：大厅整页、引导面板。
- 手机 390×844 深色：接入面板、大厅（整页）、引导面板（顶栏显示“帮我”）、数据考古室结构还原。
- 结果：`OVERFLOW []`、`ERRORS []`；已人工查看关键截图，确认过场卡居中且不遮挡后续操作、光路谜题光束与镜片状态清晰、字段拼图在 1440 宽桌面完整显示 16 格（初版 540px 最小宽度在 523px 面板内裁掉最后一格，已改为自适应列宽 + 手机 8×2 换行并复测）、手机顶栏“帮我”按钮与引导面板不溢出。

### 5.4 v2 公网静态站验证（GitHub Pages，当前版本）

- 仓库：<https://github.com/leasurey/idea-lab>；Pages：<https://leasurey.github.io/idea-lab/>。
- 2026-12-20 首次 `git push origin main` 因 `Recv failure: Connection was reset` 失败；随后重试成功，推送 `0fc8801..c293430`（包含此前未推送的文档提交 `84f36be`）。
- GitHub Actions 工作流 `Deploy static site to GitHub Pages`（run `50541701394`）：`build` 25 s、`deploy` 10 s，成功；日志有非阻断的 Node 20 action 弃用警告（`checkout@v4`、`setup-node@v4`、`configure-pages@v5`、`upload-artifact@v4`）。
- 线上资源核对：首页 HTML 900 字节，标题“脑洞研究所 · IDEA LAB”；入口 `assets/index-DNz3n7-C.js` 返回 200（789,359 字节），样式 `assets/index-COZTIQDt.css` 返回 200（245,656 字节），`art/atrium.jpg` 返回 200（325,821 字节）——与本机 v2 构建一致，确认线上已不是 `0fc8801` 的旧资源。
- `node bohr/qa/live-check.mjs`（Edge headless，1440×1000）输出 `ok: true`：接入流程、六间实验室链接、离线广场 `data-online=false`、官方策展可运行 / 暂停、工坊发布回退为离线链接（3,176 字符）并可直接回放；控制台唯一记录为预期的同源 `/api/health` 404；截图保存到 `bohr/qa/final/live-pages.png`（v2，2026-12-20 05:27）。
- 线上为纯静态模式，社区公开、在线发布 / 更新 / 撤回、远程收藏、举报与审核台在该地址仍不可用；这些只在本地完整服务中验证。

### 5.5 上一版公网部署记录（`0fc8801`，历史对照）

- 上一版新手体验版提交 `0fc8801` 后，GitHub Actions 工作流 `Deploy static site to GitHub Pages`（run `50532598700`）：`build` 25 s、`deploy` 11 s，成功；运行日志仍有一条非阻断提示：`actions/checkout@v4`、`actions/setup-node@v4`、`actions/configure-pages@v5`、`actions/upload-artifact@v4` 当前以 Node 20 为目标并被 GitHub 强制在 Node 24 上运行，当前功能正常。
- `Invoke-WebRequest`：首页 200（963 字节 HTML，标题“脑洞研究所 · IDEA LAB”），入口脚本 `./assets/index-CYSFbSvM.js` 200（387,555 字节），样式 `./assets/index-C4Dx1cuR.css` 200（165,911 字节）。
- `bohr/qa/live-check.mjs`（Edge headless，1440×1000，2026-12-20 重新运行，输出 `ok: true`）：
  1. 页面标题匹配“脑洞研究所”，接入面板可见并完成接入；
  2. 六间实验室链接全部可见；
  3. 实验广场 `gallery-status[data-online=false]`，官方策展可进入 `#/play?d=...` 并运行 / 暂停；
  4. 工坊选模板、修改标题、发布 → 弹出分享窗口，`share-url` 以 Pages 地址开头并包含 `#/play?d=...`（长度 3,176 字符），未尝试调用不可用的社区 API；
  5. 直接打开生成的离线链接，标题正确解码，运行 / 暂停正常；
  6. 截图 `bohr/qa/final/live-pages.png`（已更新；离线运行页仍可正常使用新版界面）。
- 控制台唯一错误为 `Failed to load resource: the server responded with a status of 404 ()`，来自前端探测同源 `/api/health`；静态主机没有 API，这是离线判定的预期结果，页面无未捕获异常。

## 6. 未自动化或未验证的事项

以下项目没有声称通过自动化或人工验证：

- **真实听感**：音效与环境声由 Web Audio 本地合成，开关状态与代码路径存在，但无声卡 / 人工听感验证，自动测试只确认页面无控制台错误。
- **其他浏览器与真机**：仅在 Windows 上的 Edge（Chromium）桌面及手机 / 平板模拟视口（390×844、844×390、820×1180）运行；未在 Safari、Firefox 或真实 iOS / Android / 平板设备上测试。
- **无障碍辅助技术**：使用语义标签、`aria-*`、键盘操作与减少动效偏好，但未用 NVDA / VoiceOver 等读屏软件做完整审计。
- **性能与压力**：未做并发压测、长时间浸泡测试或大型数据库（>500 作品）性能测试；管理列表上限 500 / 1000 条。
- **公网后端**：完整服务只在本地验证；没有真实公网后端、HTTPS 终止、PaaS 持久磁盘或反向代理环境下的端到端验证。GitHub Pages 只验证了静态前端（见 5.4）。
- **公网静态站网络条件**：Pages 烟测在本地网络完成，未测慢速移动网络、不同地区访问或 CDN 缓存行为。
- **v2 线上验证范围**：已对线上 v2 完成 `live-check.mjs` 的静态模式流程（接入、实验室链接、离线广场、策展运行、离线链接生成与回放）和资源哈希核对；线上没有 Node 后端，所以社区发布、远程收藏、举报、审核台未在公网验证。v2 未在真实手机 / 平板上验证，触控与布局结论来自 Edge 模拟视口与截图。
- **v2 视觉巡检的静止截图局限**：无头截图延迟超过 0.78 s 的撕裂动画和 0.9 s 的旧帧覆盖期，`v2-tour.mjs` 的普通截图无法稳定抓到中间帧；撕裂帧改用“延长清理定时器 + 暂停 Web Animations + CDP 截图”取得。虹膜转场和结局归档镜头的时间过程由 DOM 状态与动画列表验证，未做录屏逐帧审查。

## 7. 如何重新运行

```powershell
npm.cmd test                      # 62 项（9 个文件）
npm.cmd run test:server           # 7 项
npm.cmd run test:e2e              # 构建 + 16 项（v2 全量实测约 9.6 分钟）
npm.cmd run test:all              # 以上全部
npm.cmd run test:e2e:only -- tests/e2e/core.spec.ts --trace=off   # 单文件调试
node bohr/qa/v2-tour.mjs          # v2 视觉巡检，需先启动 vite preview（默认 8788）
node bohr/qa/live-check.mjs       # 线上静态站烟测（v2 部署后才有意义）
```

调试 canvas 测试时建议加 `--trace=off`；失败时会保留截图与 `error-context.md` 在 `bohr/qa/test-results/`。若 8790 端口被占用，可设置 `E2E_PORT`；若要对已运行的服务测试，设置 `E2E_BASE_URL`（此时 Playwright 不再启动自带服务，需自行确保管理员令牌为 `e2e-admin-token-123` 或相应调整测试）。
