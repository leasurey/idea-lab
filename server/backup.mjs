// IDEA LAB online SQLite backup: consistent snapshot without stopping the server.
// Usage:
//   npm run db:backup                 -> server/backups/ideaLab-YYYYMMDD-HHmmss.sqlite
//   npm run db:backup -- <file>       -> explicit output path
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

try {
  const envFile = path.resolve(ROOT, '.env');
  if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
} catch (error) {
  console.warn('无法读取 .env，将使用当前环境变量：', error?.message || error);
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function timestamp() {
  const d = new Date();
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

const rawDb = process.env.DB_PATH ?? path.join(__dirname, 'data', 'ideaLab.sqlite');
if (rawDb === ':memory:') {
  console.error('DB_PATH 为 :memory:，没有可备份的持久化数据库。');
  process.exit(1);
}
const dbPath = path.isAbsolute(rawDb) ? rawDb : path.resolve(ROOT, rawDb);
if (!fs.existsSync(dbPath)) {
  console.error(`未找到数据库：${dbPath}`);
  console.error('请确认服务至少启动过一次，或设置正确的 DB_PATH。');
  process.exit(1);
}

const outArg = process.argv[2];
const outPath = outArg
  ? path.resolve(process.cwd(), outArg)
  : path.join(__dirname, 'backups', `ideaLab-${timestamp()}.sqlite`);
if (path.resolve(outPath).toLowerCase() === path.resolve(dbPath).toLowerCase()) {
  console.error('备份文件不能与源数据库相同。');
  process.exit(1);
}
fs.mkdirSync(path.dirname(outPath), { recursive: true });
if (fs.existsSync(outPath)) {
  console.error(`备份目标已存在，不会覆盖：${outPath}`);
  process.exit(1);
}

let source;
try {
  source = new DatabaseSync(dbPath);
  const escaped = outPath.replace(/'/g, "''");
  source.exec(`VACUUM INTO '${escaped}'`);
} catch (error) {
  console.error('备份失败：', error?.message || error);
  process.exit(1);
} finally {
  try {
    source?.close();
  } catch {
    /* ignore close errors */
  }
}

// Verify that the snapshot is readable and internally consistent before reporting success.
try {
  const snapshot = new DatabaseSync(outPath, { readOnly: true });
  const integrity = snapshot.prepare('PRAGMA integrity_check').get();
  const integrityValue = integrity ? Object.values(integrity)[0] : 'unknown';
  const experiments = snapshot.prepare("SELECT COUNT(*) AS c FROM experiments").get().c;
  const reports = snapshot.prepare("SELECT COUNT(*) AS c FROM reports").get().c;
  snapshot.close();
  if (integrityValue !== 'ok') {
    console.error(`备份完整性检查未通过：${integrityValue}`);
    process.exit(1);
  }
  const bytes = fs.statSync(outPath).size;
  console.log(`备份完成：${outPath}`);
  console.log(`大小：${bytes} 字节 · 完整性：ok · 实验 ${experiments} 条 · 举报 ${reports} 条`);
} catch (error) {
  console.error('备份已生成但校验失败：', error?.message || error);
  process.exit(1);
}
