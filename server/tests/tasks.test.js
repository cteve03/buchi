import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  FIXED_NOW,
  createCourse,
  createTask,
  makeApp,
  registerAndAuth,
} from './helpers.js';

describe('任务接口', () => {
  let app;
  let db;
  let dataUser;
  let courseData;
  let courseNet;
  let ids = {};
  let seq = 0;

  async function freshUser(prefix = 'task_user') {
    seq += 1;
    return registerAndAuth(app, `${prefix}_${seq}`);
  }

  beforeAll(async () => {
    ({ app, db } = makeApp());
    dataUser = await registerAndAuth(app, 'task_dataset');

    courseData = await createCourse(app, dataUser.headers, '数据结构');
    courseNet = await createCourse(app, dataUser.headers, '计算机网络');
    const dataId = courseData.body.data.id;
    const netId = courseNet.body.data.id;

    const seedTask = async (key, payload) => {
      const res = await createTask(app, dataUser.headers, payload);
      expect(res.status).toBe(201);
      ids[key] = res.body.data.id;
    };

    await seedTask('A', {
      title: '已逾期实验',
      type: 'experiment',
      due_at: '2026-12-22T10:00:00.000Z',
      course_id: dataId,
      note: '逾期两天',
    });
    await seedTask('B', {
      title: '今日已过截止',
      due_at: '2026-12-23T09:00:00.000Z',
      course_id: netId,
    });
    await seedTask('C', {
      title: '今晚截止',
      type: 'experiment',
      due_at: '2026-12-23T15:00:00.000Z',
      course_id: netId,
    });
    await seedTask('D', {
      title: '明天截止',
      due_at: '2026-12-24T10:00:00.000Z',
      course_id: dataId,
    });
    await seedTask('E', {
      title: '下周期末',
      type: 'exam',
      due_at: '2026-12-31T10:00:00.000Z',
      course_id: dataId,
    });
    await seedTask('F', {
      title: '今天已完成',
      type: 'other',
      due_at: '2026-12-23T12:00:00.000Z',
    });
    await seedTask('G', {
      title: '100% 完成指南',
      due_at: '2027-01-05T10:00:00.000Z',
      note: '复习资料',
    });

    const done = await request(app)
      .patch(`/api/tasks/${ids.F}/complete`)
      .set(dataUser.headers)
      .send({ completed: true });
    expect(done.status).toBe(200);
    expect(done.body.data.status).toBe('DONE');
  });

  afterAll(() => db.close());

  it('未登录访问任务列表返回 401', async () => {
    const res = await request(app).get('/api/tasks');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe(401);
  });

  it('默认按截止时间升序返回全部任务', async () => {
    const res = await request(app).get('/api/tasks').set(dataUser.headers);
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
    expect(res.body.data.total).toBe(7);
    expect(res.body.data.page).toBe(1);
    expect(res.body.data.size).toBe(20);
    expect(res.body.data.items.map((t) => t.title)).toEqual([
      '已逾期实验',
      '今日已过截止',
      '今天已完成',
      '今晚截止',
      '明天截止',
      '下周期末',
      '100% 完成指南',
    ]);
    expect(res.body.data.items[0]).not.toHaveProperty('user_id');
  });

  it('视图筛选：未完成 / 今日 / 7 天内 / 已完成 / 逾期', async () => {
    const view = async (name) => {
      const res = await request(app).get(`/api/tasks?view=${name}`).set(dataUser.headers);
      expect(res.status).toBe(200);
      return res.body.data.items.map((t) => t.title).sort();
    };

    expect((await view('todo')).length).toBe(6);
    expect(await view('done')).toEqual(['今天已完成']);
    expect(await view('today')).toEqual(['今晚截止', '今日已过截止'].sort());
    expect(await view('week')).toEqual(['今晚截止', '今日已过截止', '明天截止'].sort());
    expect(await view('overdue')).toEqual(['今日已过截止', '已逾期实验']);
    expect((await view('all')).length).toBe(7);
  });

  it('STATUS 筛选、课程筛选与组合筛选', async () => {
    const done = await request(app).get('/api/tasks?status=DONE').set(dataUser.headers);
    expect(done.body.data.total).toBe(1);
    expect(done.body.data.items[0].title).toBe('今天已完成');

    const todo = await request(app).get('/api/tasks?status=TODO').set(dataUser.headers);
    expect(todo.body.data.total).toBe(6);

    const byCourse = await request(app)
      .get(`/api/tasks?course_id=${courseData.body.data.id}`)
      .set(dataUser.headers);
    expect(byCourse.body.data.total).toBe(3);
    expect(byCourse.body.data.items.map((t) => t.title).sort()).toEqual(['明天截止', '已逾期实验', '下周期末'].sort());

    const combo = await request(app)
      .get(`/api/tasks?view=today&course_id=${courseNet.body.data.id}`)
      .set(dataUser.headers);
    expect(combo.body.data.total).toBe(2);
  });

  it('关键字搜索覆盖标题、备注、课程名，并转义 LIKE 通配符', async () => {
    const get = async (q) => {
      const res = await request(app)
        .get(`/api/tasks?q=${encodeURIComponent(q)}`)
        .set(dataUser.headers);
      expect(res.status).toBe(200);
      return res.body.data;
    };

    expect((await get('实验')).items.map((t) => t.id)).toEqual([ids.A]);
    expect((await get('计算机')).items.map((t) => t.id).sort()).toEqual([ids.B, ids.C].sort());
    expect((await get('结构')).total).toBe(3);
    expect((await get('复习资料')).items.map((t) => t.id)).toEqual([ids.G]);
    expect((await get('100%')).items.map((t) => t.id)).toEqual([ids.G]);
    expect((await get('%')).total).toBe(1);
    expect((await get('_')).total).toBe(0);
    expect((await get('不存在的关键词')).total).toBe(0);
  });

  it('搜索大小写不敏感（标题与备注）', async () => {
    const user = await freshUser('search');
    await createTask(app, user.headers, { title: 'Math Quiz', note: 'Read Chapter 5' });
    await createTask(app, user.headers, { title: 'math notes' });

    const byTitle = await request(app).get('/api/tasks?q=math').set(user.headers);
    expect(byTitle.body.data.total).toBe(2);

    const byNote = await request(app).get('/api/tasks?q=chapter').set(user.headers);
    expect(byNote.body.data.total).toBe(1);
  });

  it('分页与排序参数生效，非法参数返回 400', async () => {
    const page2 = await request(app).get('/api/tasks?size=3&page=2').set(dataUser.headers);
    expect(page2.body.data.items.length).toBe(3);
    expect(page2.body.data.total).toBe(7);
    expect(page2.body.data.total_pages).toBe(3);
    expect(page2.body.data.items.map((t) => t.title)).toEqual(['今晚截止', '明天截止', '下周期末']);

    const page3 = await request(app).get('/api/tasks?size=3&page=3').set(dataUser.headers);
    expect(page3.body.data.items.length).toBe(1);

    const desc = await request(app).get('/api/tasks?sort=due_desc').set(dataUser.headers);
    expect(desc.body.data.items[0].title).toBe('100% 完成指南');

    const created = await request(app).get('/api/tasks?sort=created').set(dataUser.headers);
    expect(created.body.data.items[0].title).toBe('100% 完成指南');

    for (const query of ['view=bogus', 'status=bad', 'page=0', 'size=101', 'course_id=abc', 'sort=bad', 'page=abc']) {
      const res = await request(app).get(`/api/tasks?${query}`).set(dataUser.headers);
      expect(res.status, query).toBe(400);
      expect(res.body.code, query).toBe(400);
    }
  });

  it('统计接口返回当前用户的未完成 / 逾期 / 今日 / 7 天内数量', async () => {
    const res = await request(app).get('/api/stats/summary').set(dataUser.headers);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      total: 7,
      todo: 6,
      done: 1,
      overdue: 2,
      today: 2,
      week: 3,
      timezone: 'Asia/Shanghai',
      generated_at: FIXED_NOW.toISOString(),
    });
  });

  it('统计接口按用户隔离，新用户全部为 0', async () => {
    const other = await freshUser('stats');
    const res = await request(app).get('/api/stats/summary').set(other.headers);
    expect(res.body.data).toMatchObject({ total: 0, todo: 0, done: 0, overdue: 0, today: 0, week: 0 });
  });

  it('创建任务：必填齐全时成功，非法参数返回 400', async () => {
    const user = await freshUser('create');
    const course = await createCourse(app, user.headers, '编译原理');

    const ok = await createTask(app, user.headers, {
      title: '词法分析实验',
      type: 'experiment',
      course_id: course.body.data.id,
      due_at: '2026-12-25T23:59:00+08:00',
      note: '提交实验报告',
    });
    expect(ok.status).toBe(201);
    expect(ok.body.data).toMatchObject({
      title: '词法分析实验',
      type: 'experiment',
      course_id: course.body.data.id,
      course_name: '编译原理',
      status: 'TODO',
      completed_at: null,
      due_at: '2026-12-25T15:59:00.000Z',
    });

    const cases = [
      [{ title: '   ' }, 400],
      [{ title: '字'.repeat(81) }, 400],
      [{ title: 'x', type: 'unknown' }, 400],
      [{ title: 'x', due_at: '2026-12-25 23:59' }, 400],
      [{ title: 'x', due_at: '2026-13-40T00:00:00Z' }, 400],
      [{ title: 'x', due_at: '' }, 400],
      [{ title: 'x', note: '备'.repeat(501) }, 400],
      [{ title: 'x', course_id: 999999 }, 400],
    ];
    for (const [payload, status] of cases) {
      const res = await createTask(app, user.headers, payload);
      expect(res.status, JSON.stringify(payload)).toBe(status);
    }
  });

  it('截止时间早于当前仍允许创建，并立即算作逾期', async () => {
    const user = await freshUser('pastdue');
    const res = await createTask(app, user.headers, {
      title: '补交的作业',
      due_at: '2026-12-20T00:00:00.000Z',
    });
    expect(res.status).toBe(201);
    const stats = await request(app).get('/api/stats/summary').set(user.headers);
    expect(stats.body.data.overdue).toBe(1);
  });

  it('创建时不能引用他人的课程', async () => {
    const owner = await freshUser('owner');
    const intruder = await freshUser('intruder');
    const course = await createCourse(app, owner.headers, '操作系统');

    const res = await createTask(app, intruder.headers, {
      title: '蹭课任务',
      course_id: course.body.data.id,
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('课程不存在');
  });

  it('请求体中的 user_id / status 被忽略，不能越权写入', async () => {
    const owner = await freshUser('injectowner');
    const attacker = await freshUser('injector');
    const res = await createTask(app, attacker.headers, {
      title: '伪造字段',
      user_id: owner.userId,
      status: 'DONE',
      completed_at: '2026-01-01T00:00:00.000Z',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('TODO');
    expect(res.body.data.completed_at).toBeNull();
    expect(res.body.data).not.toHaveProperty('user_id');

    const ownerList = await request(app).get('/api/tasks').set(owner.headers);
    expect(ownerList.body.data.total).toBe(0);
  });

  it('访问、修改、删除、完成他人任务返回 403；不存在返回 404', async () => {
    const owner = await freshUser('own');
    const other = await freshUser('other');
    const task = await createTask(app, owner.headers, { title: '只属于我' });
    const id = task.body.data.id;

    const cases = [
      request(app).get(`/api/tasks/${id}`).set(other.headers),
      request(app).put(`/api/tasks/${id}`).set(other.headers).send({
        title: '改名',
        type: 'homework',
        due_at: '2026-12-30T10:00:00.000Z',
        note: '',
      }),
      request(app).patch(`/api/tasks/${id}/complete`).set(other.headers).send({ completed: true }),
      request(app).delete(`/api/tasks/${id}`).set(other.headers),
    ];
    for (const pending of cases) {
      const res = await pending;
      expect(res.status).toBe(403);
      expect(res.body.code).toBe(403);
    }

    expect((await request(app).get('/api/tasks/999999').set(owner.headers)).status).toBe(404);
    expect((await request(app).get('/api/tasks/abc').set(owner.headers)).status).toBe(400);
  });

  it('修改任务：全量字段生效，状态保持不变，且不能改成他人课程', async () => {
    const user = await freshUser('update');
    const other = await freshUser('update_other');
    const course = await createCourse(app, user.headers, '课程 A');
    const otherCourse = await createCourse(app, other.headers, '课程 B');
    const task = await createTask(app, user.headers, {
      title: '原任务',
      course_id: course.body.data.id,
    });
    const id = task.body.data.id;

    const done = await request(app)
      .patch(`/api/tasks/${id}/complete`)
      .set(user.headers)
      .send({ completed: true });
    expect(done.body.data.status).toBe('DONE');

    const updated = await request(app)
      .put(`/api/tasks/${id}`)
      .set(user.headers)
      .send({
        title: '新标题',
        type: 'exam',
        due_at: '2026-12-28T10:00:00.000Z',
        note: '改成考试',
        course_id: null,
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      title: '新标题',
      type: 'exam',
      course_id: null,
      course_name: null,
      due_at: '2026-12-28T10:00:00.000Z',
      status: 'DONE',
    });

    const badCourse = await request(app)
      .put(`/api/tasks/${id}`)
      .set(user.headers)
      .send({
        title: '新标题',
        type: 'exam',
        due_at: '2026-12-28T10:00:00.000Z',
        course_id: otherCourse.body.data.id,
      });
    expect(badCourse.status).toBe(400);

    const badPayload = await request(app)
      .put(`/api/tasks/${id}`)
      .set(user.headers)
      .send({ title: '', type: 'exam', due_at: '2026-12-28T10:00:00.000Z' });
    expect(badPayload.status).toBe(400);
  });

  it('完成与取消完成：幂等、记录 completed_at、支持切换', async () => {
    const user = await freshUser('complete');
    const task = await createTask(app, user.headers, { title: '写报告' });
    const id = task.body.data.id;

    const done = await request(app)
      .patch(`/api/tasks/${id}/complete`)
      .set(user.headers)
      .send({ completed: true });
    expect(done.body.data.status).toBe('DONE');
    expect(done.body.data.completed_at).toBe(FIXED_NOW.toISOString());

    const again = await request(app)
      .patch(`/api/tasks/${id}/complete`)
      .set(user.headers)
      .send({ completed: true });
    expect(again.body.data.completed_at).toBe(FIXED_NOW.toISOString());

    const undone = await request(app)
      .patch(`/api/tasks/${id}/complete`)
      .set(user.headers)
      .send({ completed: false });
    expect(undone.body.data.status).toBe('TODO');
    expect(undone.body.data.completed_at).toBeNull();

    const toggled = await request(app)
      .patch(`/api/tasks/${id}/complete`)
      .set(user.headers)
      .send({});
    expect(toggled.body.data.status).toBe('DONE');

    const toggledBack = await request(app).patch(`/api/tasks/${id}/complete`).set(user.headers);
    expect(toggledBack.body.data.status).toBe('TODO');

    const badBody = await request(app)
      .patch(`/api/tasks/${id}/complete`)
      .set(user.headers)
      .send({ completed: 'yes' });
    expect(badBody.status).toBe(400);
  });

  it('删除任务后详情返回 404，列表数量减少', async () => {
    const user = await freshUser('delete');
    const task = await createTask(app, user.headers, { title: '删除我' });
    const id = task.body.data.id;

    const deleted = await request(app).delete(`/api/tasks/${id}`).set(user.headers);
    expect(deleted.status).toBe(200);
    expect(deleted.body.data).toEqual({ id });

    expect((await request(app).get(`/api/tasks/${id}`).set(user.headers)).status).toBe(404);
    const list = await request(app).get('/api/tasks').set(user.headers);
    expect(list.body.data.total).toBe(0);
  });

  it('任务列表与详情按用户隔离', async () => {
    const other = await freshUser('isolated');
    const list = await request(app).get('/api/tasks').set(other.headers);
    expect(list.body.data.total).toBe(0);

    const detail = await request(app).get(`/api/tasks/${ids.A}`).set(other.headers);
    expect(detail.status).toBe(403);
  });
});
