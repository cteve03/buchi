import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { makeApp, register } from './helpers.js';

describe('认证与通用安全', () => {
  let app;
  let db;

  beforeAll(() => {
    ({ app, db } = makeApp());
  });

  afterAll(() => db.close());

  it('健康检查返回数据库状态', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.db).toBe('ok');
  });

  it('注册成功返回 token 与用户信息，且不暴露密码哈希', async () => {
    const res = await register(app, 'alice');
    expect(res.status).toBe(201);
    expect(res.body.code).toBe(0);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.username).toBe('alice');
    expect(res.body.data.user.created_at).toBe('2026-12-23T11:00:00.000Z');
    expect(res.text).not.toContain('password_hash');
    expect(res.text).not.toContain('passwordHash');
  });

  it('用户名重复（忽略大小写）返回 409', async () => {
    await register(app, 'Bob');
    const res = await register(app, 'bob');
    expect(res.status).toBe(409);
    expect(res.body.code).toBe(409);
    expect(res.body.message).toContain('已被注册');
  });

  it('非法用户名和密码返回 400 与明确提示', async () => {
    const shortName = await register(app, 'a');
    expect(shortName.status).toBe(400);
    expect(shortName.body.message).toContain('2-20');

    const badChars = await register(app, 'bad name!');
    expect(badChars.status).toBe(400);

    const shortPassword = await register(app, 'carol', '123');
    expect(shortPassword.status).toBe(400);
    expect(shortPassword.body.message).toContain('至少 6 位');
  });

  it('支持 2-20 位汉字用户名', async () => {
    const res = await register(app, '陈夏新');
    expect(res.status).toBe(201);
    expect(res.body.data.user.username).toBe('陈夏新');
  });

  it('登录成功、密码错误、用户不存在分别返回正确结果', async () => {
    const ok = await request(app).post('/api/auth/login').send({ username: 'alice', password: 'secret123' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toBeTruthy();

    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ username: 'alice', password: 'wrong-password' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.code).toBe(401);
    expect(wrong.body.message).toContain('用户名或密码');

    const missing = await request(app)
      .post('/api/auth/login')
      .send({ username: 'nobody', password: 'whatever' });
    expect(missing.status).toBe(401);
    expect(missing.body.message).toBe('用户名或密码不正确');
  });

  it('用户名登录忽略大小写', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'ALICE', password: 'secret123' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.username).toBe('alice');
  });

  it('未登录、伪造 token、过期 token 访问 /auth/me 都返回 401', async () => {
    const noToken = await request(app).get('/api/auth/me');
    expect(noToken.status).toBe(401);
    expect(noToken.body.message).toContain('请先登录');

    const malformed = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not-a-jwt');
    expect(malformed.status).toBe(401);

    const expired = jwt.sign(
      { sub: '1', username: 'alice' },
      'test-secret-at-least-32-characters-long',
      { expiresIn: '-1s', issuer: 'bu-chijiao', audience: 'bu-chijiao-web' }
    );
    const expiredRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expired}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.message).toContain('已过期');
  });

  it('携带有效 token 可以取得当前用户', async () => {
    const reg = await register(app, 'dave');
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.data.token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.username).toBe('dave');
    expect(res.body.data.id).toBe(reg.body.data.user.id);
  });

  it('请求体不是合法 JSON 时返回 400 而不是 500', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"username":');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe(400);
    expect(res.body.message).toContain('JSON');
  });

  it('设置基础安全响应头', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeTruthy();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('不存在的接口返回统一 404 响应', async () => {
    const res = await request(app).get('/api/not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ code: 404, message: '接口不存在', data: null });
  });

  it('登录接口按配置限流，超过阈值返回 429', async () => {
    const { app: limited, db: limitedDb } = makeApp({
      rateLimit: true,
      authRateLimit: 3,
      authRateLimitWindowMs: 60000,
    });
    try {
      for (let i = 0; i < 3; i += 1) {
        const res = await request(limited)
          .post('/api/auth/login')
          .send({ username: `ghost${i}`, password: 'whatever' });
        expect(res.status).toBe(401);
      }
      const blocked = await request(limited)
        .post('/api/auth/login')
        .send({ username: 'ghost4', password: 'whatever' });
      expect(blocked.status).toBe(429);
      expect(blocked.body.code).toBe(429);
    } finally {
      limitedDb.close();
    }
  });
});
