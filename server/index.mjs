// IDEA LAB production server: API + static dist + SQLite.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createIdeaApp } from './app.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load optional .env from the project root without adding a dependency. Existing environment variables win.
try {
  const envFile = path.resolve(__dirname, '..', '.env');
  if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
} catch (error) {
  console.warn('无法读取 .env，将使用当前环境变量：', error?.message || error);
}

const port = Number.parseInt(process.env.PORT ?? '8787', 10);
const host = process.env.HOST ?? '0.0.0.0';

if (!Number.isFinite(port) || port < 1 || port > 65535) {
  console.error('无效的 PORT 环境变量。应为 1–65535 的整数。');
  process.exit(1);
}

let instance;
try {
  instance = createIdeaApp();
} catch (error) {
  console.error('无法启动 IDEA LAB 服务：', error?.message || error);
  process.exit(1);
}

const { app, close, adminEnabled, dbPath, distDir } = instance;
const server = app.listen(port, host, () => {
  const shownHost = host === '0.0.0.0' ? '127.0.0.1' : host;
  console.log(`IDEA LAB server listening on http://${shownHost}:${port}`);
  console.log(`  static: ${distDir}`);
  console.log(`  sqlite: ${dbPath}`);
  console.log(`  admin console: ${adminEnabled ? 'enabled (ADMIN_TOKEN configured)' : 'disabled (set ADMIN_TOKEN with at least 8 characters to enable)'}`);
});

server.on('error', (error) => {
  if (error?.code === 'EADDRINUSE') {
    console.error(`端口 ${port} 已被占用。请关闭占用该端口的程序，或通过 PORT 环境变量指定其他端口。`);
  } else {
    console.error('HTTP 服务启动失败：', error?.message || error);
  }
  close();
  process.exit(1);
});

let closing = false;
function shutdown(signal) {
  if (closing) return;
  closing = true;
  console.log(`收到 ${signal}，正在关闭服务…`);
  const force = setTimeout(() => {
    console.error('服务关闭超时，强制退出。');
    process.exit(1);
  }, 5000);
  force.unref();
  server.close(() => {
    close();
    clearTimeout(force);
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
