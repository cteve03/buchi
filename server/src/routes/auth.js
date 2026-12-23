import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { ApiError, ok } from '../errors.js';
import { loginSchema, registerSchema } from '../schemas.js';
import { hashPassword, signToken, verifyPassword } from '../security.js';
import { publicUser } from '../serializers.js';
import { nowIso } from '../time.js';
import { requireAuth } from '../middleware/auth.js';

export function createAuthRouter(db, config) {
  const router = Router();

  const limiter = config.rateLimit
    ? rateLimit({
        windowMs: config.authRateLimitWindowMs,
        limit: config.authRateLimit,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { code: 429, message: '操作太频繁，请稍后再试', data: null },
      })
    : (_req, _res, next) => next();

  const findByUsername = db.prepare(
    'SELECT id, username, password_hash, created_at FROM users WHERE username = ?'
  );
  const insertUser = db.prepare(
    'INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)'
  );

  router.post('/register', limiter, async (req, res) => {
    const input = registerSchema.parse(req.body ?? {});

    if (findByUsername.get(input.username)) {
      throw new ApiError(409, '该用户名已被注册，换一个试试');
    }

    const passwordHash = await hashPassword(input.password, config.bcryptRounds);
    let id;
    try {
      const info = insertUser.run(input.username, passwordHash, nowIso(config));
      id = Number(info.lastInsertRowid);
    } catch (err) {
      if (String(err?.code || '').includes('SQLITE_CONSTRAINT')) {
        throw new ApiError(409, '该用户名已被注册，换一个试试');
      }
      throw err;
    }

    const user = { id, username: input.username, created_at: nowIso(config) };
    ok(res, { token: signToken(user, config), user: publicUser(user) }, 201);
  });

  router.post('/login', limiter, async (req, res) => {
    const input = loginSchema.parse(req.body ?? {});
    const row = findByUsername.get(input.username);
    const passOk = row ? await verifyPassword(input.password, row.password_hash) : false;
    if (!row || !passOk) {
      throw new ApiError(401, '用户名或密码不正确');
    }

    const user = { id: row.id, username: row.username, created_at: row.created_at };
    ok(res, { token: signToken(user, config), user: publicUser(user) });
  });

  router.get('/me', requireAuth(db, config), (req, res) => {
    ok(res, publicUser(req.user));
  });

  return router;
}
