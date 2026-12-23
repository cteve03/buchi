import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dbPath = path.join(root, 'server', 'data', 'e2e.db');

for (const suffix of ['', '-shm', '-wal']) {
  fs.rmSync(dbPath + suffix, { force: true });
}

process.env.NODE_ENV = 'production';
process.env.PORT = '3102';
process.env.HOST = '127.0.0.1';
process.env.DB_PATH = dbPath;
process.env.WEB_DIST = path.join(root, 'web', 'dist');
process.env.JWT_SECRET = 'e2e-secret-at-least-32-characters-long';
process.env.APP_TZ = 'Asia/Shanghai';
process.env.BCRYPT_ROUNDS = '4';
process.env.AUTH_RATE_LIMIT = '1000';
process.env.LOG_REQUESTS = '0';

await import('../server/src/index.js');
