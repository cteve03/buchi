import { createApp } from './app.js';
import { openDb } from './db.js';
import { assertProductionConfig, config } from './config.js';

try {
  assertProductionConfig(config);
} catch (err) {
  console.error(`[启动失败] ${err.message}`);
  process.exit(1);
}

const db = openDb(config.dbPath);
const app = createApp({ db, config });

const server = app.listen(config.port, config.host, () => {
  console.log(
    `[不迟交] API 已启动：http://${config.host}:${config.port}  (${config.nodeEnv}，时区 ${config.appTz})`
  );
  console.log(`[不迟交] 数据库：${config.dbPath}`);
});

let closing = false;
function shutdown(signal) {
  if (closing) return;
  closing = true;
  console.log(`[不迟交] 收到 ${signal}，正在关闭……`);
  server.close(() => {
    try {
      db.close();
    } catch {
      /* ignore */
    }
    process.exit(0);
  });
  const timer = setTimeout(() => process.exit(1), 5000);
  timer.unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
