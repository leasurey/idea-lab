# 部署与运行

本项目有两种真实可用的运行形态：

1. **完整模式（Node 单进程）**：Express 同时提供 REST API、SQLite 持久化与构建后的 `dist/` 静态前端。社区公开、收藏计数、举报自动隐藏、审核台都可用。
2. **纯静态模式**：只托管 `dist/`。官方策展、六间实验室、主线、工坊、本机存档与链接分享可用；社区广场显示“离线模式”，不提供在线发布、举报与审核台。

页面不会把离线模式伪装成在线；`实验广场` 顶部状态与发布弹窗都会说明当前能力。

## 1. 环境要求

- **Node.js 24 或更新版本**（服务端使用内置 `node:sqlite`；Node 22 的 `node:sqlite` 仍是实验特性，未作为目标环境）
- npm（随 Node 安装）
- 可选：Microsoft Edge 或 Chrome，用于端到端测试
- 不需要 Docker、数据库服务或任何外部 API Key

验证环境：

```powershell
node -v      # 本项目验证于 v24.21.0
npm -v
```

## 2. 本地开发

```powershell
npm install
npm run dev
```

`npm run dev` 通过 `concurrently` 同时启动：

- 分享 API：`node server/index.mjs`（默认 <http://127.0.0.1:8787>）
- Vite 开发服务器：<http://127.0.0.1:5173>，`/api` 代理到 API

首次运行会在 `server/data/` 创建 SQLite 文件（已加入 `.gitignore`）。未设置 `ADMIN_TOKEN` 时审核台接口返回 503，这是预期行为。

> Windows PowerShell 若提示“禁止运行脚本”，使用 `npm.cmd` / `npx.cmd` 代替 `npm` / `npx`，或调整执行策略；不要为此关闭系统安全防护。

## 3. 生产模式（推荐用于完整功能）

```powershell
npm ci
npm test
npm run build
npm start
```

- `npm run build` 先执行 `tsc --noEmit`，再执行 `vite build`，输出到 `dist/`。v2 构建产物约：`dist/index.html` 0.96 kB、CSS 245.66 kB（gzip 46.01 kB）、JS 789.36 kB（gzip 255.44 kB）；页面采用急加载单包以保证 View Transition 快照稳定，没有按路由拆包。
- `dist/art/` 与 `dist/story/` 由 `public/art`、`public/story` 复制而来（六张场景 JPG，约 2 MB），上传或打包时必须连同 `dist/` 一起保留。
- `npm start` 运行 `server/index.mjs`：自动读取项目根目录的 `.env`（如果存在），已存在的环境变量优先。
- 默认监听 `0.0.0.0:8787`，同源提供页面与 API：
  - 站点：<http://127.0.0.1:8787/>
  - 健康检查：<http://127.0.0.1:8787/api/health> → `{"ok":true,"service":"idea-lab-api","admin":false,"time":...}`

### 环境变量

复制 `.env.example` 为 `.env` 后编辑，或直接在进程环境中设置。

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `PORT` | `8787` | HTTP 端口 |
| `HOST` | `0.0.0.0` | 绑定地址；仅本机使用设 `127.0.0.1` |
| `DB_PATH` | `server/data/ideaLab.sqlite` | SQLite 文件；相对路径相对**项目根目录**；`:memory:` 用于测试 |
| `ADMIN_TOKEN` | 空 | 审核台令牌；长度小于 8 或为空时管理接口返回 503 |
| `CORS_ORIGINS` | `http://127.0.0.1:5173,http://localhost:5173` | 允许跨源访问 API 的前端来源，逗号分隔；支持 `*`（不建议） |
| `TRUST_PROXY` | `0` | 仅当服务位于**一层**可信反向代理后设为 `1`，否则限流会按代理 IP 计数 |
| `DIST_DIR` | `dist` | 静态目录（可用环境变量覆盖，相对路径相对项目根目录） |
| `VITE_API_BASE` | 空 | 仅前端构建时使用，见“前后端分域部署” |

**生成管理员令牌**（PowerShell）：

```powershell
$token = node -e "console.log(require('node:crypto').randomBytes(24).toString('hex'))"
```

把结果写入 `.env` 的 `ADMIN_TOKEN=`，重启服务。`.env` 已在 `.gitignore` 中，不要提交或截图泄露。

### 启动日志与健康检查

服务启动会打印端口、静态目录是否存在、数据库路径、管理员功能是否启用、CORS 来源。部署后至少验证：

```powershell
Invoke-RestMethod http://127.0.0.1:8787/api/health | ConvertTo-Json
Invoke-WebRequest http://127.0.0.1:8787/ -UseBasicParsing | Select-Object StatusCode
```

## 4. 纯静态托管

```powershell
npm ci
npm run build
```

把 `dist/` 目录内容原样上传到任意静态主机即可。要点：

- `vite.config.ts` 使用 `base: './'`，资源为相对路径，可部署在域名根路径或子路径（如 `https://user.github.io/repo/`）。
- 前端使用 `HashRouter`，所有页面 URL 形如 `/#/lab/math`，不需要服务器端 SPA 重写规则。
- 不要把 `dist/index.html` 直接用 `file://` 打开：浏览器会因模块脚本的源限制阻止加载，必须经 HTTP(S) 提供。
- 上传时确认 `dist/art/`、`dist/story/`、`dist/assets/` 与 `.nojekyll` 都在；只传 `index.html` 或漏掉图片会出现缺失背景。
- v2 的站内转场使用 View Transitions API：支持的浏览器（新版 Chromium / Edge / Safari）会播放圆形虹膜；不支持或开启“减少动画”时自动退回普通导航与淡入，不影响功能。常驻星图为 canvas 2D，无需 WebGL。
- 纯静态模式下 `GET /api/health` 会 404 / 返回 HTML，前端在 2 秒超时后进入离线模式；社区公开列表为空，本机发布与链接分享仍可用。

### 纯静态模式的能力对照

| 功能 | 纯静态 | 完整模式 |
| --- | --- | --- |
| 六间实验室、主线、结局、工坊、档案 | ✅ | ✅ |
| 本机存档、导入导出、成就 | ✅ | ✅ |
| 官方策展 3 个实验 | ✅ | ✅ |
| 离线链接分享 `#/play?d=...` | ✅ | ✅ |
| 发布到社区、更新 / 撤回远程作品 | ❌（仅本机离线分享） | ✅ |
| 社区列表、搜索排序、远程收藏计数 | ❌ | ✅ |
| 举报与自动隐藏、审核台 | ❌ | ✅ |
| 管理员令牌 / 编辑令牌 | 不适用 | ✅ |

### 当前已发布的纯静态站点

- GitHub 仓库：<https://github.com/leasurey/idea-lab>
- 公开静态站：<https://leasurey.github.io/idea-lab/>
- **v2 状态（2026-12-20，已上线）**：本地 v2 提交 `c293430` 已推送到 GitHub `main`（一并推送此前本地文档提交 `84f36be`）；GitHub Actions run `50541701394` 成功（`build` 25 s / `deploy` 10 s）。线上入口为 `assets/index-DNz3n7-C.js` 与 `assets/index-COZTIQDt.css`，`art/atrium.jpg` 返回 200；`node bohr/qa/live-check.mjs` 输出 `ok: true`（唯一控制台错误为静态站预期的 `/api/health` 404）。此前一次 `git push` 曾因 `Recv failure: Connection was reset` 失败，重试后成功——后续推送仍可能受网络影响，以 Actions 与线上哈希为准。
- 当前线上 v2 产物核对：`dist/index.html` 引用 `./assets/index-DNz3n7-C.js`（789,359 字节，gzip 255.44 kB）与 `./assets/index-COZTIQDt.css`（245,656 字节，gzip 46.01 kB），`dist/art/atrium.jpg` 325,821 字节、`dist/story/act-1..5.jpg` 已随构建发布；若重新构建导致哈希变化，以 `dist/index.html` 实际引用为准。
- v2 发布方式：推送 `main` 触发 GitHub Actions `Deploy static site to GitHub Pages`（run `50541701394`，2026-12-20，build 25 s / deploy 10 s，成功；带 Node 20 action 弃用警告）
- 上一版（`0fc8801`）实测核验记录，保留对照：
  - 首页 `HTTP 200`，标题“脑洞研究所 · IDEA LAB”，入口脚本 `./assets/index-CYSFbSvM.js` 返回 `200`（387,555 字节），样式 `./assets/index-C4Dx1cuR.css` 返回 `200`（165,911 字节）；
  - `node bohr/qa/live-check.mjs` 用真实浏览器完成：接入 → 六间实验室链接可见 → 广场显示离线（`data-online=false`）→ 运行官方策展 → 工坊发布回退为 `#/play?d=...` 离线链接（约 3.2 KB）→ 打开该链接并正常解码、运行、暂停；截图见 `bohr/qa/final/live-pages.png`；
  - 浏览器控制台有 **1 条预期内的 404**：静态主机上不存在 `/api/health`，前端以此判定离线模式；不是页面脚本异常。

该地址是**纯静态前端**：可完整游玩单机内容、使用官方策展与离线链接分享；不包含公网分享后端、社区广场和审核台。公网后端未部署的原因与可选路径见下一节。

## 5. 公网部署完整模式

以下平台均可运行 Node 24 服务，本项目**未在云端验证**这些平台的配置，因此不提供“已验证可用”的托管链接；仅给出与代码匹配的部署要点。

### 方案 A：单进程全栈（VPS / 容器 / 支持 Node 24 的 PaaS）

1. 构建：`npm ci && npm run build`
2. 启动：`npm start`（或 `node server/index.mjs`）
3. 必须设置：
   - `HOST=0.0.0.0`、`PORT` 使用平台注入值；
   - `DB_PATH` 指向**持久化磁盘**（例如 `/data/ideaLab.sqlite`），否则重新部署会丢失社区作品与举报；
   - `ADMIN_TOKEN` 设置为强随机值，或明确留空关闭审核台；
   - `CORS_ORIGINS` 留空或只列同源域名（同源不需要 CORS）。
4. 平台若自动提供 HTTPS，直接使用；VPS 建议前置 Caddy / Nginx 并启用 HTTPS，同时设置 `TRUST_PROXY=1`。
5. 仅运行**一个实例**：SQLite 文件与内存限流都按单进程设计，不要水平扩容多个实例共享同一文件。

**反向代理注意**

- 代理需转发 `Host`、`X-Forwarded-For`、`X-Forwarded-Proto`；
- 只经过一层代理时 `TRUST_PROXY=1`；多层代理会使 `req.ip` 取值变化，需要按 Express `trust proxy` 规则调整；
- 请求体上限为 80 KB，单个作品被独立校验，前端另有限制。

Caddy 示例：

```caddyfile
lab.example.com {
  reverse_proxy 127.0.0.1:8787
}
```

Nginx 片段：

```nginx
location / {
  proxy_pass http://127.0.0.1:8787;
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto $scheme;
}
```

### 方案 B：静态前端 + 独立 API

适用于前端放在 GitHub Pages（或任意 CDN），后端放在另一台支持 Node 24 的主机。

1. **构建前端**时设置 API 地址并启用 CORS：

   ```powershell
   $env:VITE_API_BASE = 'https://api.example.com'
   npm run build
   ```

2. **启动后端**时允许前端来源：

   ```powershell
   $env:CORS_ORIGINS = 'https://leasurey.github.io'
   # 如果为自定义域名，写完整来源，如 https://lab.example.com（不带末尾斜杠）
   ```

3. 前端会调用 `${VITE_API_BASE}/api/...`。`VITE_API_BASE` 是构建时变量，修改后必须重新构建；不要把任何密钥写进 `VITE_` 变量，因为它会出现在浏览器代码里。
4. 官方策展与离线链接不依赖 API；社区功能只在健康检查成功时启用。

### 为什么没有公网后端

当前执行环境没有云主机、容器平台或隧道服务的账号与持久化存储凭据，无法实际部署并验证一个持久的 Node + SQLite 服务。因此交付物只声明已实际验证的本地后端，以及已实际发布并验证的 GitHub Pages 静态前端；不使用“假部署”或临时隧道冒充正式服务。

## 6. GitHub Pages 自动部署（纯静态）

仓库包含 `.github/workflows/deploy-pages.yml`：推送到 `main` 或手动 `workflow_dispatch` 时，在 GitHub Actions 中执行 `npm ci`、`npm run build`，并把 `dist/` 发布到 GitHub Pages。`public/.nojekyll` 随构建复制到 `dist/`。

手动重新部署（维护者）：

```powershell
git push origin main
gh run list --workflow deploy-pages.yml --limit 3
gh run watch <run-id>
```

首次启用或排障：

```powershell
gh api repos/leasurey/idea-lab/pages
# 若尚未启用：
gh api -X POST repos/leasurey/idea-lab/pages -f build_type=workflow
```

发布后验证：首页返回 200、资源使用 `./assets/...` 相对路径、直接打开 `/#/lab/math` 等路由可访问、`dist/art` 与 `dist/story` 场景图可加载、广场显示离线模式。GitHub Pages 是静态托管，**不执行** `server/` 下的 Node 服务。

**v2 部署记录与后续重新部署核对**（2026-12-20 已完成 `c293430` 的 1–5 步；以下是后续改动的检查清单）：

1. `git status` 应包含 v2 改动与 `public/art/`、`public/story/`、`src/components/InstituteField.tsx`、`src/core/cinematic.ts`、`src/styles/cinema.css`、`tests/reality-phase.test.ts`、`bohr/qa/v2/`、`bohr/qa/v2-tour.mjs`；不要提交 `_dbg` 类临时探针、`.env`、`server/data` 或本地测试库。
2. 提交并 `git push origin main`（若连接失败，先确认网络 / 代理，不要改成强制推送）。`c293430` 推送时已把此前本地未推送的 `84f36be` 一并带上；以后若再有连接失败，重试前先用 `git ls-remote origin -h refs/heads/main` 确认远端是否已收到。
3. `gh run list --workflow deploy-pages.yml --limit 3` 与 `gh run watch <run-id>` 确认 `build`、`deploy` 均成功。
4. 打开线上站点或运行 `node bohr/qa/live-check.mjs`：接入页标题应为“今晚，门没锁。”，接入按钮“接入 IDEA”；进入后大厅应出现轨道六门与“IDEA LAB”巨字；打开主线应进入全屏影院；现实区应看到「跃迁」按钮。若仍是旧版“欢迎来到脑洞研究所”或“进入研究所”文案，说明 CDN / Pages 尚未刷新或部署失败。
5. 核对首页引用的 `assets/index-*.js` 哈希已更新为 v2 构建值（如 `index-DNz3n7-C.js`），并在浏览器控制台确认没有 404（除预期的 `/api/health` 离线探测）。

## 7. 数据备份、恢复与升级

### 备份

SQLite 默认文件：`server/data/ideaLab.sqlite`（WAL 模式，运行时可能同时存在 `-wal`、`-shm` 文件）。

**推荐步骤（一致性最好）**：

1. 优雅停止服务（`Ctrl+C` 或进程管理器发送 `SIGTERM`），服务会关闭 HTTP 与数据库连接；
2. 把 `server/data/ideaLab.sqlite`（及同目录同前缀的 `-wal` / `-shm`，如果仍在）复制到独立目录；
3. 核对备份文件存在、大小非零；记录时间；
4. 重新启动服务并检查 `/api/health`。

**在线备份（不中断服务）**：内置 `server/backup.mjs` 使用 SQLite 的 `VACUUM INTO` 生成一致性快照，并在完成前以只读方式打开备份执行 `PRAGMA integrity_check` 与记录计数校验。

```powershell
npm run db:backup
# 输出：server/backups/ideaLab-YYYYMMDD-HHmmss.sqlite

# 或指定路径（不会覆盖已存在的文件）：
npm run db:backup -- D:\backups\ideaLab-before-upgrade.sqlite
```

脚本会读取 `.env` 或环境变量中的 `DB_PATH`；如果数据库文件不存在、`DB_PATH` 为 `:memory:`、目标已存在或完整性校验失败，会以非零退出码结束。建议在每次升级、发布内容前备份，并把备份复制到与项目不同的位置。

### 恢复

1. 停止服务；
2. 保留当前故障文件（改名备份），把已验证的备份复制为 `DB_PATH` 指向的文件，确保同目录没有残留旧 `-wal` / `-shm`；
3. 启动服务，访问 `/api/health` 与实验广场确认数据。

### 升级流程

1. 备份数据库与 `.env`（`.env` 单独保管，不入库）；
2. 停止服务；
3. `git pull` → `npm ci` → `npm test` → `npm run test:server` → `npm run build`；
4. 启动 → 检查健康接口 → 用浏览器或端到端烟测确认发布 / 阅读 / 审核；
5. 出问题时回滚代码与数据库备份。

## 8. 安全与运维说明

- **服务端不执行上传内容**：只校验、清洗并存储 JSON；前端在同一套受限规则引擎里执行。表达式由自定义解析器求值，不使用 `eval`。
- **客户端上传上限**：JSON 请求体 80 KB；前端离线分享链接载荷另有 16,000 字符上限。
- **管理员**：单一共享令牌，比较前做 SHA-256 与恒定时间比较；令牌仅存于审核页标签页的 `sessionStorage`，关闭标签页即失效。不存在多管理员账号或权限分级。
- **编辑令牌**：发布时返回一次，数据库仅保存 SHA-256 哈希。只有持有令牌的浏览器能更新 / 撤回；令牌丢失后只能由管理员处理。
- **举报去重**：基于 `x-client-id`（浏览器本地生成并保存的随机 ID）与 `(experiment_id, reporter)` 唯一约束。访问者可清除本地 ID 重新计数，因此这是轻量防滥用，不是强身份认证。
- **自动隐藏**：3 个不同举报者举报后作品转为 `hidden`，立即从公开列表与按 ID 读取中消失；管理员可恢复或永久移除。
- **限流**：内存令牌桶，按 IP + 操作桶计数（单进程有效，重启后清零）：
  - 列表 600 / 分钟、读取 900 / 分钟、收藏 300 / 分钟、运行计数 600 / 分钟；
  - 发布 30 / 10 分钟、更新 60 / 10 分钟、删除 30 / 10 分钟；
  - 举报 120 / 10 分钟；管理员接口 300 / 分钟；健康检查没有限流。
- **安全响应头**：`X-Content-Type-Options: nosniff`、`Referrer-Policy: no-referrer`、`X-Frame-Options: DENY`；静态与 API 同源时无需 CORS。未设置 CSP（页面使用内联样式与 canvas），如部署在严格环境请自评估。
- **无账号系统**：没有密码、邮箱、OAuth 或云存档；不要把敏感个人信息填入代号、简介、举报说明或作品内容。社区内容是公开的。
- **HTTPS**：本地 HTTP 足够；公网部署应在反向代理或平台层启用 HTTPS。
- **依赖安全**：以 `package-lock.json` 锁定版本；升级依赖后重新运行测试与构建。

## 9. 常见问题

| 现象 | 处理 |
| --- | --- |
| `EADDRINUSE` | 端口被占用；设置 `PORT` 为其他值或停止占用进程 |
| `No such built-in module: node:sqlite` 或启动即报错 | Node 版本过低；升级到 Node 24+ |
| 审核台登录提示未启用（503） | 设置至少 8 个字符的 `ADMIN_TOKEN` 并重启 |
| 审核台提示令牌错误（401） | 检查 `.env` 是否被当前工作目录正确加载、是否还在用旧令牌；清除页面 `sessionStorage` 后重试 |
| 登录后管理列表为空 | 尚未有社区发布作品，或全部已被永久删除；官方策展不显示在管理列表 |
| 静态站白屏 | 确认通过 HTTP(S) 访问，而不是 `file://`；确认 `dist/assets` 完整上传；检查是否错误设置了 `VITE_API_BASE` |
| Pages 上广场显示离线 | 预期行为：纯静态没有后端；完整社区功能需按第 5 节部署 API |
| 发布时提示无法连接分享服务 | 后端未运行或 `VITE_API_BASE` 地址错误；此时仍可选择离线链接分享 |
| 双击 `dist/index.html` 打不开 | 改用 `npm start`、`npm run preview` 或任意静态服务器 |
