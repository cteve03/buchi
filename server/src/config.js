import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..');
const projectRoot = path.resolve(serverRoot, '..');
const nodeEnv = process.env.NODE_ENV || 'development';

export const config = {
  nodeEnv,
  port: Number(process.env.PORT || 3001),
  host: process.env.HOST || '127.0.0.1',
  dbPath: process.env.DB_PATH || path.join(serverRoot, 'data', 'app.db'),
  webDist: process.env.WEB_DIST
    ? path.resolve(process.env.WEB_DIST)
    : path.join(projectRoot, 'web', 'dist'),
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS || 10),
  appTz: process.env.APP_TZ || 'Asia/Shanghai',
  rateLimit: process.env.RATE_LIMIT !== '0',
  authRateLimit: Number(process.env.AUTH_RATE_LIMIT || 50),
  authRateLimitWindowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS || 10 * 60 * 1000),
  trustProxy: process.env.TRUST_PROXY === '1',
  serveStatic: process.env.SERVE_STATIC !== '0',
  logRequests: process.env.LOG_REQUESTS !== '0',
  // 测试时可注入固定时间：() => new Date('2026-12-23T11:00:00Z')
  now: null,
};

export function assertProductionConfig(cfg) {
  if (cfg.nodeEnv !== 'production') return;
  const secret = cfg.jwtSecret;
  if (!secret || secret === 'dev-only-secret-change-me' || secret.length < 32) {
    throw new Error(
      '生产环境必须在 server/.env 中设置至少 32 位的 JWT_SECRET（当前缺失或仍为开发默认值）。'
    );
  }
}

export function isProduction(cfg) {
  return cfg.nodeEnv === 'production';
}
