import request from 'supertest';
import { createApp } from '../src/app.js';
import { config as baseConfig } from '../src/config.js';
import { openDb } from '../src/db.js';

/** 固定时间：2026-12-23 19:00（Asia/Shanghai），方便断言“今日 / 7 天内 / 逾期”。 */
export const FIXED_NOW = new Date('2026-12-23T11:00:00.000Z');

export function makeApp(overrides = {}) {
  const db = openDb(':memory:');
  const config = {
    ...baseConfig,
    nodeEnv: 'test',
    jwtSecret: 'test-secret-at-least-32-characters-long',
    jwtExpiresIn: '1h',
    bcryptRounds: 4,
    appTz: 'Asia/Shanghai',
    rateLimit: false,
    serveStatic: false,
    logRequests: false,
    now: () => new Date(FIXED_NOW.getTime()),
    ...overrides,
  };
  const app = createApp({ db, config });
  return { app, db, config };
}

export async function register(app, username, password = 'secret123') {
  return request(app).post('/api/auth/register').send({ username, password });
}

export function bearer(res) {
  return `Bearer ${res.body.data?.token}`;
}

export async function registerAndAuth(app, username) {
  const res = await register(app, username);
  if (res.status !== 201) {
    throw new Error(`register ${username} failed: ${res.status} ${res.text}`);
  }
  const token = res.body.data.token;
  const headers = { Authorization: `Bearer ${token}` };
  return { res, token, headers, userId: res.body.data.user.id };
}

export async function createCourse(app, headers, name = '数据结构', extra = {}) {
  return request(app)
    .post('/api/courses')
    .set(headers)
    .send({ name, teacher: '王老师', term: '2026 秋', ...extra });
}

export async function createTask(app, headers, payload) {
  return request(app)
    .post('/api/tasks')
    .set(headers)
    .send({
      title: '测试任务',
      type: 'homework',
      due_at: '2026-12-24T15:59:00.000Z',
      note: '',
      course_id: null,
      ...payload,
    });
}
