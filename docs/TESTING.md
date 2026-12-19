# 测试报告

测试日期：**2026-12-20**（Asia/Shanghai）
环境：Windows 10 x64（10.0.19045）· PowerShell · Node **v24.21.0** · npm 11.19.0 · 浏览器：系统安装的 Microsoft Edge（Playwright 通过 `executablePath` 使用）

## 1. 最终结果总览

执行命令：`npm run test:all`（依次运行单元测试、服务集成测试、构建 + 端到端测试）。

| 层级 | 命令 | 结果 | 备注 |
| --- | --- | --- | --- |
| TypeScript 类型检查 | `npm run typecheck` | 通过 | `tsc --noEmit`，包含在 `npm run build` 内 |
| 单元 / 引擎测试 | `npm test` | **6 个文件，48 项全部通过** | 2.68 s |
| 服务集成测试 | `npm run test:server` | **7 项全部通过** | 368.44 ms，内存 SQLite，真实 HTTP 监听 |
| 生产构建 | `npm run build` | 通过 | 2300 个模块，7.62 s；主入口 gzip 120.57 kB |
| 端到端测试 | `npm run test:e2e` | **15 项全部通过** | 3.8 min，单 worker，桌面 + 手机横竖屏 + 平板 + 服务端 |
| 视觉巡检 | `node bohr/qa/final-tour.mjs` | 26 张截图，0 个页面 / 控制台错误 | 生产服务，内存数据库 |
| 公网静态站烟测 | `node bohr/qa/live-check.mjs` | 通过（1 条预期内 404 控制台记录） | 针对 <https://leasurey.github.io/idea-lab/>，Edge 真实浏览器 |
| 开发代理烟测 | 手动启动 API + Vite | 通过 | 经 5173 访问 `/api/health` 返回 `ok`，首页 200 |
| 数据库备份脚本 | `server/backup.mjs` | 通过（合成临时库） | 生成快照、`integrity_check=ok`、拒绝覆盖已存在目标、退出码正确 |

完整终端输出保存在 `bohr/qa/test-run-final.log`。最终 `test:all` 退出码为 `0`。

> 端到端测试前会执行 `npm run build`，`npm run test:e2e:only` 可跳过构建直接复用当前 `dist/`。`playwright.config.ts` 默认先寻找 `E2E_BROWSER_PATH`、系统 Edge、系统 Chrome；都没有时需安装 Playwright 浏览器（`npx playwright install chromium`）。

## 2. 单元与引擎测试（Vitest）

`vitest.config.ts` 只收集 `tests/**/*.test.ts`（不含 `tests/e2e`），纯 Node 环境，无浏览器依赖。

| 文件 | 数量 | 覆盖内容 |
| --- | --- | --- |
| `tests/math.test.ts` | 8 | 表达式求值（隐式乘法、常量、函数）；拒绝代码样输入与未知函数；多项式 / 复合函数求导；高阶导数、代入、化简与数值校验；极限探测（有限、无穷、未定义）；数列分类（收敛、发散、周期、非法）；阶乘 / 斐波那契 / 汉诺塔轨迹；Logistic 稳定、周期与混沌区间 |
| `tests/data.test.ts` | 6 | A-17 被覆盖字节与旧温度 21.5；B-03 2 字节前缀与对齐；对齐统计、十六进制 / 二进制 / Base64 编码；16 字节 LAB1 结构通过校验；大端整数 / ASCII 往返；IDX-01 数组逐步操作到达答案 |
| `tests/network.test.ts` | 6 | IPv4 转换与子网判断；配置解析与行错误；DNS + 端口直连；关闭端口与未知主机失败原因；代理路径；三个任务修复前失败、修复后成功 |
| `tests/creator.test.ts` | 8 | 全部策展实验与模板通过校验；拒绝缺输出、未知变量、危险表达式、越界设置；清洗不可信字段、标签去重、重复变量；三类空白模板可用；比较运算；捕食者—猎物模板运行与历史；实时输入夹取、序列上限与最大步数停止；阈值模板逻辑与事件 |
| `tests/storage-share.test.ts` | 10 | 存档构建与无损解析；拒绝非存档与不支持版本；归一化恶意 / 损坏数据；保留合法草稿的远程元数据；主存档写入与滚动备份；主档损坏时从备用恢复；无存档时新建；离线链接往返并剥离私有发布字段；拒绝畸形 / 篡改 / 超长载荷；远程 ID 与离线链接 URL 构造 |
| `tests/story.test.ts` | 10 | 五幕顺序、对白与任务；六间实验室无门槛开放；各幕标志条件；第五幕无必修任务并以三选一结束；18 份证据 ID 唯一且标志可解析；成就由真实状态驱动且不锁实验室；等级单调且不锁任何功能 |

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

## 4. 端到端测试（Playwright，15 项）

配置：`playwright.config.ts` 在 8790 端口自动启动 `node server/index.mjs`（`DB_PATH=:memory:`、`ADMIN_TOKEN=e2e-admin-token-123`、`HOST=127.0.0.1`），单 worker 顺序执行；失败截图保存到 `bohr/qa/test-results/`；trace 仅首次重试开启（当前 `retries: 0`，因此默认不记录 trace 以保持 canvas 测试速度）。

| 文件 | 项 | 场景与关键断言 | 用时 |
| --- | --- | --- | --- |
| `core.spec.ts` | 1 | 两步接入；六间实验室从开始即全部可见可进入；大厅显示欢迎语；实验室访问记录 | 8.6 s |
| | 2 | 跳过开场对白；提交记录按钮在任务未完成时禁用并提示“还有 2 项研究任务”；任务文案存在 | 4.4 s |
| | 3 | 主题 跟随系统 → 浅色 → 刷新后保持 → 深色；数学实验记录后刷新仍在；导出 JSON（校验文件名、`app`、`kind`、姓名与标志）；修改导出内容后经粘贴框导入并确认，显示新姓名与 `Lv.2 助理研究员`；导入后自动回到档案总览；非法存档被拒绝且不覆盖现有状态 | 8.8 s |
| | 4 | 假设板：创建假设（问题 + 预测）；关联最新实验日志；标记“得到支持”并触发成就“猜想与检验”；刷新后重新打开面板，假设内容、关联日志与已支持状态仍在 | 9.6 s |
| `labs.spec.ts` | 1 | 数学：函数记录；三阶符号求导（含 `derivative` 输出）；Logistic `r=3.9` 显示混沌并记录 | 7.0 s |
| | 2 | 数据：A-17 输入 `21.5` 通过；IDX-01 输入 `12` 通过 | 5.0 s |
| | 3 | 网络：通过真实拓扑检查器修复 3 个故障任务（DNS、r1 静态路由、代理上游），逐一验证成功并写入日志 / 标志 | 16.5 s |
| | 4 | 认知：不一致报告被拒绝并给出反馈；改选为自洽组合后通过 | 4.9 s |
| | 5 | 平行现实区：用 `walkTo` 键盘闭环真实行走，α/β/γ 收集三段相位信息，γ 核心终端输入 `7-4-9` 解锁揭示面板；检查 `reality.clue.1..3`、`reality.solved` | 49.8 s |
| `mobile.spec.ts` | 1 | 390×844 竖屏触控视口：接入；底部五栏导航（桌面侧栏隐藏）；沿底部导航进入主线并跳过演出；9 个路由逐一检查无横向溢出；按住触屏 D-pad 从“前厅”进入“档案廊”；切换 β 再回 α | 9.4 s |
| | 2 | 844×390 手机横屏：底部导航、侧栏隐藏；大厅 / 数学 / 现实区 / 工坊 / 档案无横向溢出；现实区 D-pad 与互动按钮可见，可切换 γ | 4.8 s |
| | 3 | 820×1180 平板竖屏（触控）：底部导航；8 个路由无横向溢出；`tap()` 工坊模板后编辑器标题与发布按钮可见且无溢出 | 8.0 s |
| `sharing.spec.ts` | 1 | 两个独立浏览器上下文：创作者选模板、改名、发布并捕获 `#/play?id=exp_...`；访客接入后打开广场（在线状态）、社区公开卡片、收藏（`aria-pressed=true`、计数 1）、运行、运行页收藏状态、提交举报（选择原因 + 说明）；管理员用令牌登录，核对实验与举报记录，隐藏（API 404）→ 恢复（API 200）；创作者修改标题并更新（同一链接、版本 2），访客广场搜索到新标题；创作者撤回，API 404，原链接显示错误页 | 17.0 s |
| | 2 | 官方策展可从广场进入离线链接 `#/play?d=...`，运行后步数递增、可暂停、可收藏 | 5.6 s |
| `story-full.spec.ts` | 1 | 真实实验串联完整主线：第一幕数学函数 + 访问第二个实验室 → 第二幕 A-17、Logistic、网络故障 1 → 第三幕结构还原 7 字段、认知自洽报告、网络多跳 → 第四幕三现实探索 + `749` → 第五幕三种结局卡片；选择“共同提问”并确认；重新抉择后“已体验”保留；再选“留白”；核验 `ending`、`endings`、证据数量与大厅结局状态语 | 1.1 min |

任务封装位于 `tests/e2e/labTasks.ts`，通用操作位于 `tests/e2e/helpers.ts`（接入、路由、存档读取、等待标志、按住按键、`walkTo` 基于遥测的闭环移动、关闭分享弹窗等）。

**稳定性处理记录**：一次全量运行中，现实区用例在从观测室返回的走廊门洞处卡住（`walkTo(4.5, 3.6) did not converge; last position (10.29, 3.73)`）。原因是测试驱动目标的 y 坐标贴近 1 格宽门洞的碰撞边界，角色被墙边挡住后仍持续按水平方向键。产品地图与碰撞未改动；测试改为沿走廊中线 `y = 3.5` 行走、默认容差从 0.14 收紧到 0.12，并在 `walkTo` 中增加“本轮位移 < 0.02 时沿垂直方向脱困”的逻辑。修正后 `labs.spec.ts -g "reality lab" --repeat-each=2` 两次通过（37.8 s、54.5 s），最终全量 15 项通过（现实区 49.8 s）。

## 5. 视觉与响应式巡检

脚本：`bohr/qa/final-tour.mjs`（生产服务 + 内存数据库，自动监听 `pageerror` 与 `console.error`）。输出目录：`bohr/qa/final/`，共 26 张：

- 桌面 1440×1000 深色：大厅、主线任务、数学（函数 / 混沌 / 数列）、数据结构还原、网络故障排查、平行现实区、工坊编辑器、工坊运行中、实验广场、运行页、档案页（整页）。
- 桌面 1440×1000 浅色：大厅、数学、平行现实区、工坊（阈值模板）、实验广场。
- 移动 390×844 深色：大厅、主线、平行现实区静止 / D-pad 移动后、工坊模板页、工坊编辑器、实验广场、档案页。

运行结果：0 个页面错误、0 个控制台错误。已人工查看的关键截图确认：

- 深色与浅色主题下卡片、表单、图表、按钮对比度正常；平行现实区地图在浅色主题保持深色场景，文字面板随主题切换。
- 移动端大厅、现实区、工坊编辑器、广场底部导航与安全区正常；移动端端到端测试同时断言 9 个主要路由无横向滚动。
- 平行现实区在桌面端增加了紧凑标题规则，地图主体在 1000px 高度视口内基本完整可见。
- 修复了工坊变量表角色选项文字被截断的问题（“实时输入（可拖动）”改为“实时输入”）。

巡检截图为真实运行截图，保存在仓库 `bohr/qa/final/` 供复查；不参与构建。

### 5.1 公网静态站验证（GitHub Pages）

- 仓库：<https://github.com/leasurey/idea-lab>；Pages 环境：<https://leasurey.github.io/idea-lab/>。
- GitHub Actions 工作流 `Deploy static site to GitHub Pages`（run `50522447647`）：`build` 24 s、`deploy` 9 s，成功；运行日志有一条非阻断提示：`actions/checkout@v4`、`actions/setup-node@v4`、`actions/configure-pages@v5`、`actions/upload-artifact@v4` 当前以 Node 20 为目标并被 GitHub 强制在 Node 24 上运行，当前功能正常。
- `Invoke-WebRequest`：首页 200（963 字节 HTML），入口脚本 200（361,645 字节）。
- `bohr/qa/live-check.mjs`（Edge headless，1440×1000）：
  1. 页面标题匹配“脑洞研究所”，接入面板可见并完成接入；
  2. 六间实验室链接全部可见；
  3. 实验广场 `gallery-status[data-online=false]`，官方策展可进入 `#/play?d=...` 并运行 / 暂停；
  4. 工坊选模板、修改标题、发布 → 弹出分享窗口，`share-url` 以 Pages 地址开头并包含 `#/play?d=...`（长度 3,176 字符），未尝试调用不可用的社区 API；
  5. 直接打开生成的离线链接，标题正确解码，运行 / 暂停正常；
  6. 截图 `bohr/qa/final/live-pages.png`。
- 控制台唯一错误为 `Failed to load resource: the server responded with a status of 404 ()`，来自前端探测同源 `/api/health`；静态主机没有 API，这是离线判定的预期结果，页面无未捕获异常。

## 6. 未自动化或未验证的事项

以下项目没有声称通过自动化或人工验证：

- **真实听感**：音效与环境声由 Web Audio 本地合成，开关状态与代码路径存在，但无声卡 / 人工听感验证，自动测试只确认页面无控制台错误。
- **其他浏览器与真机**：仅在 Windows 上的 Edge（Chromium）桌面及手机 / 平板模拟视口（390×844、844×390、820×1180）运行；未在 Safari、Firefox 或真实 iOS / Android / 平板设备上测试。
- **无障碍辅助技术**：使用语义标签、`aria-*`、键盘操作与减少动效偏好，但未用 NVDA / VoiceOver 等读屏软件做完整审计。
- **性能与压力**：未做并发压测、长时间浸泡测试或大型数据库（>500 作品）性能测试；管理列表上限 500 / 1000 条。
- **公网后端**：完整服务只在本地验证；没有真实公网后端、HTTPS 终止、PaaS 持久磁盘或反向代理环境下的端到端验证。GitHub Pages 只验证了静态前端（见 5.1）。
- **公网静态站网络条件**：Pages 烟测在本地网络完成，未测慢速移动网络、不同地区访问或 CDN 缓存行为。

## 7. 如何重新运行

```powershell
npm.cmd test                      # 48 项
npm.cmd run test:server           # 7 项
npm.cmd run test:e2e              # 构建 + 15 项（约 4 分钟）
npm.cmd run test:all              # 以上全部
npm.cmd run test:e2e:only -- tests/e2e/core.spec.ts --trace=off   # 单文件调试
```

调试 canvas 测试时建议加 `--trace=off`；失败时会保留截图与 `error-context.md` 在 `bohr/qa/test-results/`。若 8790 端口被占用，可设置 `E2E_PORT`；若要对已运行的服务测试，设置 `E2E_BASE_URL`（此时 Playwright 不再启动自带服务，需自行确保管理员令牌为 `e2e-admin-token-123` 或相应调整测试）。
