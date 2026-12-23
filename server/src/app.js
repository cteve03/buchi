import express from 'express';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { ZodError } from 'zod';
import { ApiError, fail } from './errors.js';
import { createAuthRouter } from './routes/auth.js';
import { createCoursesRouter } from './routes/courses.js';
import { createTasksRouter } from './routes/tasks.js';
import { createStatsRouter } from './routes/stats.js';

export function createApp({ db, config }) {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);

  const cspDirectives = helmet.contentSecurityPolicy.getDefaultDirectives();
  // 本地开发与内网演示走 HTTP，禁用 upgrade-insecure-requests，避免浏览器把资源请求升级成 HTTPS。
  delete cspDirectives['upgrade-insecure-requests'];
  app.use(
    helmet({
      contentSecurityPolicy: { directives: cspDirectives },
    })
  );
  app.use(express.json({ limit: '100kb' }));

  if (config.logRequests !== false) {
    app.use((req, res, next) => {
      const start = process.hrtime.bigint();
      res.on('finish', () => {
        const ms = Number(process.hrtime.bigint() - start) / 1e6;
        const pathname = req.originalUrl.split('?')[0];
        console.log(
          `${new Date().toISOString()} ${req.method} ${pathname} ${res.statusCode} ${ms.toFixed(1)}ms`
        );
      });
      next();
    });
  }

  app.get('/api/health', (_req, res) => {
    try {
      db.prepare('SELECT 1').get();
      res.json({
        code: 0,
        message: 'ok',
        data: { status: 'ok', db: 'ok', time: new Date().toISOString(), version: '1.0.0' },
      });
    } catch {
      res.status(503).json({ code: 503, message: '数据库不可用', data: null });
    }
  });

  app.use('/api/auth', createAuthRouter(db, config));
  app.use('/api/courses', createCoursesRouter(db, config));
  app.use('/api/tasks', createTasksRouter(db, config));
  app.use('/api/stats', createStatsRouter(db, config));

  app.use('/api', (_req, res) => fail(res, 404, '接口不存在'));

  const indexFile = path.join(config.webDist, 'index.html');
  const staticReady = config.serveStatic !== false && fs.existsSync(indexFile);

  if (staticReady) {
    app.use(
      express.static(config.webDist, {
        index: false,
        maxAge: '1h',
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path.startsWith('/api')) return next();
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexFile, (err) => {
        if (err) next(err);
      });
    });
  }

  app.use((_req, res) => {
    res
      .status(404)
      .type('text/plain; charset=utf-8')
      .send('不迟交 API 运行中。开发环境请打开 Vite 地址；生产环境请先执行 npm run build。');
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, next) => {
    if (res.headersSent) return next(err);

    if (err instanceof ApiError) {
      return fail(res, err.status, err.message, err.code);
    }
    if (err instanceof ZodError) {
      const first = err.issues?.[0];
      return fail(res, 400, first?.message || '请求参数不正确');
    }
    if (err?.type === 'entity.parse.failed') {
      return fail(res, 400, '请求体不是合法的 JSON');
    }
    if (err?.type === 'entity.too.large') {
      return fail(res, 413, '请求体过大');
    }
    if (String(err?.code || '').includes('SQLITE_CONSTRAINT')) {
      return fail(res, 409, '数据冲突，请检查后重试');
    }

    console.error('[server error]', err);
    return fail(res, 500, '服务器内部错误，请稍后重试');
  });

  return app;
}
