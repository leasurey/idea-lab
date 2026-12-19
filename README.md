# 脑洞研究所 · IDEA LAB

**A Playground for Curious Minds**

一个可以直接运行的网页游戏：六间始终开放的互动实验室、五幕主线《未完成的答案》、可选择并回看的三种结局、模块化的原创实验编辑器，以及带审核台的公开分享系统。

- 前端：React 19 + TypeScript + Vite 7 + React Router 7（HashRouter）
- 分享服务：Express 5 + Node 24 内置 `node:sqlite`
- 测试：Vitest 62 项、Node 服务集成测试 7 项、Playwright 端到端测试 16 项（桌面、手机竖屏 / 横屏、平板、新手引导与双上下文分享流程）
- 为第一次玩的人准备：大厅「不知道从哪开始？」与全站右上角「引路」助手、一键直达正确页签、每间实验室的「一句话」说明，以及不打断操作的导航与过场
- 数据边界：研究存档只保存在当前浏览器；公开分享只在你主动发布时发生，并明确区分“静态链接分享”和“在线分享服务”

**本地版本（本次 v2 重构，已在本机完整验证）**：源码在 `E:\gameme`，运行 `npm run dev` 或 `npm run build && npm start` 即可体验全部内容，包括新的全屏影院式主线、相位墙走廊、现场撕裂式现实切换、虹膜镜头转场与常驻动态研究所星图。

**在线地址**：<https://leasurey.github.io/idea-lab/> 目前仍是上一版构建（`0fc8801`）。本次 v2 重构已通过本机全量测试，但当前机器到 GitHub 的连接被重置，尚未推送；网络恢复后按 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) 推送并运行 `node bohr/qa/live-check.mjs` 才算上线。源码仓库：<https://github.com/leasurey/idea-lab>。

![研究所大厅](bohr/qa/v2/03-lobby-dark.png)

## 快速开始

要求：**Node.js 24+**（服务端使用内置 `node:sqlite`）与 npm。Windows 上如果 PowerShell 阻止 `npm.ps1`，把下文的 `npm` 换成 `npm.cmd` 即可。

```powershell
npm install
npm run dev
```

- 前端开发地址：<http://127.0.0.1:5173/>
- 分享 API：<http://127.0.0.1:8787/>（Vite 将 `/api` 代理到它）
- 首次打开会进入两步接入流程（起名 / 选主题 → 选起点）；六间实验室从接入起全部开放，没有等级或剧情门槛。选错或留空都能随时改。

### 生产模式（单进程：API + 构建后的前端）

```powershell
npm run build
npm start
```

然后打开 <http://127.0.0.1:8787/>。默认以 `dist/` 作为静态目录、使用 `server/data/ideaLab.sqlite` 保存公开作品与举报。

### 可选配置

复制 `.env.example` 为 `.env` 后修改；`npm start` / `npm run dev` 会自动读取 `.env`，已存在的进程环境变量优先。

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `8787` | API / 生产站点端口 |
| `HOST` | `0.0.0.0` | 监听地址；只想本机访问时设为 `127.0.0.1` |
| `DB_PATH` | `server/data/ideaLab.sqlite` | SQLite 文件；相对路径以项目根目录为基准；`:memory:` 为临时内存库 |
| `ADMIN_TOKEN` | 空 | 内容审核台令牌。为空或不足 8 个字符时管理接口返回 503，默认关闭 |
| `CORS_ORIGINS` | `http://127.0.0.1:5173,http://localhost:5173` | 允许跨源调用的前端来源，逗号分隔 |
| `TRUST_PROXY` | `0` | 仅当位于一个可信反向代理之后时设为 `1` |
| `VITE_API_BASE` | 空 | 前端与 API 不同源时，在**构建时**指定 API 地址（如 `https://api.example.com`） |

## 你现在可以做什么

| 模块 | 内容 |
| --- | --- |
| **数学实验室** | 真实表达式解析与求值（无 `eval`）、函数图像、复合函数、符号求导 0–4 阶与数值校验、极限探测、数列分类、递归/迭代与 Hanoi、Logistic 映射、分岔图与李雅普诺夫指数 |
| **数据考古室** | 二进制 / 十六进制 / 位翻转、虚构档案 A-17/B-03/C-09 的差分与错位对齐、16 字节结构还原与校验和、数组索引逐步推演 |
| **网络实验室** | 可拖拽编辑的虚拟拓扑、检查器、数据包逐跳动画、DNS、静态路由、代理转发、端口检查、三个可修复的故障任务；全部为本地确定性模拟 |
| **认知实验室** | 四个歧义 / 推论文本样本；为一种解释选择证据、推理强度与问题类型，验证论证是否自洽；允许多种合理解释 |
| **平行现实区** | 可探索的 2.5D 第七观测站（四个房间、20×12 格）；α/β/γ 三个现实中门、物件与 NPC 行为不同；α 观测室有“转动三面镜子把星光引进镜片”的视觉光路谜题，跨现实收集 7、4、9；核心终端室前新增只容两人宽的两道相位墙走廊，α 全封、β 与 γ 各挡一段，必须 γ → β → γ 折返换道（Shift / F / X、屏幕「跃迁」或标签页切换）；现实切换时把旧画面冻结成斜切片、伴随相位色裂缝与 RGB 错位抽走，再落入新现实 |
| **自由创造工坊** | 组合变量、数学、逻辑、事件、数据序列与输出模块；声明式 JSON + 受限规则引擎；实时预览、草稿、导入导出、发布、更新、撤回 |
| **主线档案《未完成的答案》** | 五幕完整剧情：初次接入 → 异常记录 → 交叉验证 → 未完成的答案 → 新的问题；每幕 16–19 句开场、结幕 10–25 句，真实实验驱动的任务；三种结局各有 14–15 句后日谈，均可体验和回看；剧情以全屏影院式舞台呈现：每幕原创场景图、人物徽记、逐句大字字幕、进度分段、自动播放、空格 / 回车 / → 或点击推进、可选回看抽屉，不再使用聊天记录滚动框 |
| **新手引导与导航** | 大厅「不知道从哪开始？」与顶栏「引路」按当前进度给唯一一个下一步；大厅卡片一键直达；数学 / 数据 / 网络实验室支持 `?tab=` 页签直达；点击站内链接触发从点击点张开的圆形虹膜 View Transition，同时背后常驻 canvas 的星图与轨道朝目标方向摆动；不支持 View Transition 或减少动画时回退为纯淡入 |
| **研究员档案** | 等级与 15 项成就（只记录成长，不锁定任何实验室）、18 份证据档案、实验日志、假设板、结局收藏、本地存档导出/导入/重置、主题与音效设置 |
| **实验广场与审核台** | 官方策展、社区公开、本机发布、本地收藏；运行、收藏、复制链接、举报；同一作品被 3 个不同访问者举报后自动隐藏；管理员可隐藏、恢复、永久移除 |

详细玩法与操作见 [docs/USER_GUIDE.md](docs/USER_GUIDE.md)。

![主线影院 · 第一幕](bohr/qa/v2/08-story-cinema.png)

![平行现实区 · 相位墙走廊](bohr/qa/v2/13b-reality-gate-crop.png)

## 部署与分享模式

| 模式 | 前端 | 后端 | 分享能力 |
| --- | --- | --- | --- |
| **静态模式** | 任意静态托管（如 GitHub Pages）或 `vite preview` | 无 | 官方策展 3 个实验 + 本机作品；分享通过 `#/play?d=<base64url>` 把完整配置编码在链接中；没有社区广场、在线收藏、举报和审核台。界面会明确显示“当前未连接分享服务”。 |
| **完整模式** | `npm start` 同源提供 `dist/`，或 `VITE_API_BASE` 指向独立 API | Node 服务 + SQLite | 社区公开列表、按 ID 分享、运行计数、收藏、举报自动隐藏、管理员审核；更新/撤回对原链接立即生效。 |

本项目**不会**把纯静态部署伪装成联网服务。静态站点的真实能力边界、GitHub Pages 部署方式、反向代理与备份说明见 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)。

## 项目结构

```text
idea-lab/
├─ index.html / vite.config.ts / tsconfig.json / vitest.config.ts / playwright.config.ts
├─ package.json / package-lock.json / .env.example / .gitignore
├─ src/
│  ├─ main.tsx / App.tsx                 应用入口、路由、外壳、常驻星图、虹膜转场、主题、引导流程
│  ├─ components/                        InstituteField（常驻动态 canvas）、LabFrame、GuideBuddy、ExperimentRunner、LineChart、BifurcationCanvas、Modal、ui；SceneFX 为旧版过场文件，v2 已不再挂载
│  ├─ core/
│  │  ├─ types.ts / labs.ts / story.ts   结构、实验室元数据（含「一句话」说明）、五幕主线 / 三结局 / 18 份证据 / 15 项成就
│  │  ├─ guide.ts / cinematic.ts         新手下一步引导逻辑、View Transition 导航标记与减少动画判断
│  │  ├─ store.tsx / storage.ts          全局状态、自动保存与恢复、XP、记录、导入导出
│  │  ├─ share.ts                        分享 API 客户端与链接编解码
│  │  ├─ audio.ts / format.ts            本地合成音效与环境声（含相位撕裂噪声）、格式化
│  │  ├─ math/                           安全表达式、符号微积分、序列/递归/Logistic
│  │  ├─ data/archive.ts                 虚构档案、差分、结构、索引谜题
│  │  ├─ network/engine.ts               IP/路由/代理/DNS 仿真与三组故障拓扑
│  │  ├─ reality/light.ts                α 观测室光路谜题的纯逻辑（可单测）
│  │  └─ creator/                        实验定义类型、校验器、规则引擎、模板
│  ├─ pages/
│  │  ├─ Lobby.tsx / Story.tsx / Profile.tsx / Gallery.tsx / PlayPage.tsx / Admin.tsx
│  │  ├─ math/（7 个子实验） / math 外壳 MathLab.tsx（支持 ?tab= 直达）
│  │  ├─ DataLab.tsx / NetworkLab.tsx / CognitiveLab.tsx（前两者支持 ?tab= 直达）
│  │  ├─ RealityLab.tsx + reality/map.ts（含 PHASE_GATES）、reality/render.ts、reality/LightPuzzle.tsx
│  │  ├─ Workshop.tsx + workshop/blocks.tsx
│  │  └─ ...
│  └─ styles/global.css、labs.css、cinema.css（v2 视觉 / 影院 / 相位走廊 / 镜头转场覆盖层）
├─ public/art/atrium.jpg、public/story/act-1..5.jpg（六张原创 AI 生成场景图，已裁为 1672×940，无外部 IP）
├─ server/
│  ├─ app.mjs                             Express 应用工厂（API、静态托管、校验、审核）
│  ├─ index.mjs                           生产入口（.env、监听、优雅关闭）
│  ├─ backup.mjs                          在线 SQLite 快照备份（npm run db:backup）
│  ├─ server.test.mjs                     服务集成测试
│  └─ data/                               SQLite 默认目录（运行时创建，已忽略）
├─ public/.nojekyll                       静态托管（GitHub Pages）保留标记
├─ .github/workflows/deploy-pages.yml     静态前端自动发布工作流
├─ tests/
│  ├─ math.test.ts / data.test.ts / network.test.ts / creator.test.ts
│  ├─ storage-share.test.ts / story.test.ts / guide.test.ts / reality-light.test.ts
│  ├─ reality-phase.test.ts               相位墙走廊可达性、单现实不可通过、两开关最短路径（4 项）
│  └─ e2e/                                Playwright 端到端测试（含 helper 与任务封装）
├─ docs/                                  用户、部署、数据、测试与清单文档
└─ bohr/qa/                               自动截图巡检脚本（v2-tour.mjs 等）与 v2/ 32 张截图；final/、polish/ 为旧版历史记录
```

## 架构与关键实现

- **前端状态**：`GameProvider` 维护不可变 `GameState`；每次变更后 320 ms 防抖写入 `localStorage`，覆盖主存档前将上一份有效存档滚入备用键；`pagehide` / 页面隐藏时立即落盘。
- **安全表达式**：`src/core/math/expression.ts` 自行分词、递归下降解析并求值；支持隐式乘法、常量与 27 个函数；不使用 `eval` / `new Function`。`calculus.ts` 在 AST 上做符号求导、化简与代入，并用有限差分校验。
- **声明式实验**：`ExperimentDef` 只描述变量、模块与设置；`engine.ts` 的校验器将不可信输入裁剪为安全定义，规则引擎逐 tick 执行数学、逻辑、事件、数据与输出模块，并限制步数、表达式长度、事件数与序列长度。服务端有独立的等价校验与内容过滤，**从不执行**上传内容。
- **主线驱动**：`STORY_ACTS` 的任务是对 `GameState.progress.flags` 的纯函数检查；实验室完成真实操作后写入标志、日志、证据与 XP，剧情页只读取这些结果。
- **分享后端**：单个 Node 进程提供 REST API 与静态站点；SQLite 使用 WAL。发布时生成独立编辑令牌，数据库只保存其 SHA-256 哈希；公开读取与管理列表永不返回令牌或哈希。举报以 `(experiment_id, reporter)` 唯一约束去重。
- **视觉系统**：`InstituteField` 以固定全屏 canvas 绘制轨道巨构、IDEA 奇点、光子环、星点与门节点，随指针视差和换页摆动；暗色以黑曜石 / 冰蓝为主，浅色切为骨白 / 墨色编辑主题，标题用衬线字，面板用玻璃拟态。
- **镜头转场**：站内左键链接在 document 捕获阶段交给 View Transitions API，以点击点为圆心做圆形虹膜展开；`navigateWithGate` 先标记 `html[data-vt]`，再 `flushSync` 导航，动画结束后置为 `settled`。所有页面改为急加载，避免懒加载 chunk 在快照之后才完成；浏览器不支持或减少动画时直接普通导航并回退淡入。脚本实测 `::view-transition-old(root)` / `::view-transition-new(root)` 动画在点击后运行。
- **相位走廊（Effect and Cause 式穿越）**：`PHASE_GATES` 把 20×12 地图中的 10–13 列 × 8–9 行八格定义为随现实开合的相位格；α 全部封闭，β / γ 各留出不同通道。核心室通往上层的旧门在所有现实里都封死，避免绕路。单元测试穷举状态空间，证明任一单一现实都无法穿过、最短解需两次切换（γ → β → γ）且先下道后上道；e2e 用真实按键与点击「跃迁」走通。
- **现实切换表现**：切换前用 `canvas.toDataURL('image/jpeg', 0.82)` 固化旧画面，`.reality-rift` 把旧帧做成斜切片向左抽走，叠加相位色裂缝、撕裂辉光、RGB 幽灵、故障扫描条与暗角，约 0.9 秒后移除；同时加入按键噪声与下滑的相位音。`Shift` / `F` / `X` 在当前与上一个现实间切换，`Q` / `1` / `2` / `3` 依旧直达 α/β/γ。
- **影院式主线**：`Story.tsx` 用 `createPortal` 把全屏舞台挂到 `document.body`，避开路由容器动画造成的包含块；每幕有场景图、幕名开场、说话者徽记、单句大字字幕、分段进度、自动播放与可选回看。`空格` / `回车` / `→` 或点击舞台推进，控件不触发推进。
- **零基础引导**：`src/core/guide.ts` 的 `nextGuideStep(state)` 只读取真实进度，返回唯一“下一步”及可直接导航的页签级路由；`GuideBuddy` 顶栏助手与大厅卡片共用同一份逻辑，避免“说明和按钮对不上”。`GuideBuddy` 面板、View Transition、`InstituteField`、现实撕裂与光路谜题都会在 `prefers-reduced-motion` 或用户设置“减少动画”时简化 / 跳过。
- **原创场景图**：`public/art/atrium.jpg` 与 `public/story/act-1..5.jpg` 是本次用图像生成工具创作并裁切的本地资源，不含任何现成影视、游戏或动漫 IP 角色与标志；CSS 中一律通过 `new URL(..., document.baseURI)` 解析绝对路径。
- **视觉化解密**：α 观测室的光路谜题把三面可点击 / 可键盘操作的镜子放在 5×5 玻璃星图上，光束、接收镜片与“提示”高亮实时反馈；数据考古室的 16 字节“字段拼图”彩色长条与分段标签把抽象的字段切分变成看得见的覆盖过程。

更完整的数据结构与 API 说明见 [docs/DATA_AND_SAVES.md](docs/DATA_AND_SAVES.md)。

## 测试

```powershell
npm run typecheck      # TypeScript 检查
npm test               # Vitest 单元/引擎测试（9 个文件，62 项）
npm run test:server    # Node 服务集成测试（7 项，内存 SQLite）
npm run build          # 类型检查 + 生产构建
npm run test:e2e       # 构建 + Playwright 端到端（16 项，自动启动 8790 端口的内存数据库服务）
npm run test:all       # 单元 + 服务 + 构建 + 端到端
npm run db:backup      # 在线 SQLite 快照备份
```

端到端测试默认使用已安装的 Microsoft Edge / Chrome（`playwright.config.ts` 自动探测）；如需其他浏览器可设置 `E2E_BROWSER_PATH`。测试结果、覆盖范围与未自动化验证项见 [docs/TESTING.md](docs/TESTING.md)。

## 诚实的能力边界

- 公开社区、举报与审核台需要运行中的 Node 分享服务；纯静态托管只提供策展实验与链接分享。
- 后端已在本地通过集成测试与端到端测试，但没有付费云主机或容器平台的部署凭据，因此未声称提供公网后端；如需公网社区，请按 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) 部署 `server/`。
- 没有账号体系与云同步；研究存档只在本机浏览器，换设备需导出/导入 JSON。
- 平行现实区仍是单张地图、四个房间加一条两格宽的相位走廊的轻量可探索场景；网络、数据、认知均为专门设计的模拟 / 固定样本，不是真实网络抓包、真实文件改写或通用语义评分。
- 本次 v2 的在线静态站尚未更新：GitHub 连接被重置，托管地址仍是上一版 `0fc8801`；本地源码、构建、测试与截图都已按 v2 验证，部署后需再用 `node bohr/qa/live-check.mjs` 复查。
- 场景图是本项目用生成工具原创的静态 JPG（每张约 300–420 KB），不依赖外链；当前前端为急加载单包（JS gzip 约 255 KB，CSS gzip 约 46 KB），换来转场稳定，代价是首屏比按页分包略大。
- 内容审核是关键词 / 外链过滤 + 3 次不同访客举报自动隐藏 + 人工审核台，不是通用内容安全平台。

完整的“已完成 / 未完成或受限”对照见 [docs/CHECKLIST.md](docs/CHECKLIST.md)。

## 文档索引

- [用户指南](docs/USER_GUIDE.md)：玩法、六间实验室、主线与结局、创作工坊、分享与审核
- [部署与运行](docs/DEPLOYMENT.md)：本地、生产、静态托管、GitHub Pages、反向代理、备份、安全
- [存档与数据结构](docs/DATA_AND_SAVES.md)：`GameState`、本地键、导入导出格式、实验 Schema、数据库表、API、分享链接
- [测试报告](docs/TESTING.md)：自动化结果、端到端清单、视觉巡检、未覆盖项
- [完成度清单](docs/CHECKLIST.md)：逐项需求对照与已知限制
