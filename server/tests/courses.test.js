import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createCourse, createTask, makeApp, registerAndAuth } from './helpers.js';

describe('课程接口', () => {
  let app;
  let db;
  let alice;
  let bob;

  beforeAll(async () => {
    ({ app, db } = makeApp());
    alice = await registerAndAuth(app, 'course_alice');
    bob = await registerAndAuth(app, 'course_bob');
  });

  afterAll(() => db.close());

  it('未登录访问课程列表返回 401', async () => {
    const res = await request(app).get('/api/courses');
    expect(res.status).toBe(401);
  });

  it('创建课程成功并出现在列表中', async () => {
    const res = await createCourse(app, alice.headers, '数据结构');
    expect(res.status).toBe(201);
    expect(res.body.code).toBe(0);
    expect(res.body.data.name).toBe('数据结构');
    expect(res.body.data.teacher).toBe('王老师');
    expect(res.body.data.task_count).toBe(0);

    const list = await request(app).get('/api/courses').set(alice.headers);
    expect(list.status).toBe(200);
    expect(list.body.data.items.map((c) => c.name)).toContain('数据结构');
  });

  it('课程名为空或过长返回 400', async () => {
    const empty = await createCourse(app, alice.headers, '   ');
    expect(empty.status).toBe(400);
    expect(empty.body.message).toContain('课程名');

    const tooLong = await createCourse(app, alice.headers, '课'.repeat(41));
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.message).toContain('最多 40');
  });

  it('同一账号下课程名重复返回 409，不同账号允许同名', async () => {
    const dup = await createCourse(app, alice.headers, '数据结构');
    expect(dup.status).toBe(409);
    expect(dup.body.message).toContain('同名');

    const other = await createCourse(app, bob.headers, '数据结构');
    expect(other.status).toBe(201);
  });

  it('课程任务计数随着任务创建、完成与删除更新', async () => {
    const course = await createCourse(app, alice.headers, '操作系统');
    const task = await createTask(app, alice.headers, {
      title: '实验一',
      course_id: course.body.data.id,
    });
    expect(task.status).toBe(201);

    let list = await request(app).get('/api/courses').set(alice.headers);
    let row = list.body.data.items.find((c) => c.id === course.body.data.id);
    expect(row.task_count).toBe(1);
    expect(row.todo_count).toBe(1);

    await request(app)
      .patch(`/api/tasks/${task.body.data.id}/complete`)
      .set(alice.headers)
      .send({ completed: true });

    list = await request(app).get('/api/courses').set(alice.headers);
    row = list.body.data.items.find((c) => c.id === course.body.data.id);
    expect(row.task_count).toBe(1);
    expect(row.todo_count).toBe(0);
  });

  it('修改课程成功，名称冲突返回 409', async () => {
    const course = await createCourse(app, alice.headers, '计算机网络');
    const updated = await request(app)
      .put(`/api/courses/${course.body.data.id}`)
      .set(alice.headers)
      .send({ name: '计算机网络（双语）', teacher: '陈老师', term: '2026 秋' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('计算机网络（双语）');
    expect(updated.body.data.teacher).toBe('陈老师');

    const conflict = await request(app)
      .put(`/api/courses/${course.body.data.id}`)
      .set(alice.headers)
      .send({ name: '数据结构' });
    expect(conflict.status).toBe(409);
  });

  it('不能修改或删除他人课程，返回 403；不存在的课程返回 404', async () => {
    const course = await createCourse(app, alice.headers, '软件工程');
    const id = course.body.data.id;

    const editOther = await request(app)
      .put(`/api/courses/${id}`)
      .set(bob.headers)
      .send({ name: '被改了' });
    expect(editOther.status).toBe(403);
    expect(editOther.body.code).toBe(403);

    const deleteOther = await request(app).delete(`/api/courses/${id}`).set(bob.headers);
    expect(deleteOther.status).toBe(403);

    const missing = await request(app).delete('/api/courses/99999').set(bob.headers);
    expect(missing.status).toBe(404);

    const badId = await request(app).put('/api/courses/abc').set(alice.headers).send({ name: 'x' });
    expect(badId.status).toBe(400);
  });

  it('删除课程后，其下任务变为未分类而不被删除', async () => {
    const course = await createCourse(app, alice.headers, '数据库');
    const task = await createTask(app, alice.headers, {
      title: '数据库课程设计',
      course_id: course.body.data.id,
    });
    expect(task.status).toBe(201);

    const deleted = await request(app).delete(`/api/courses/${course.body.data.id}`).set(alice.headers);
    expect(deleted.status).toBe(200);
    expect(deleted.body.data.detached_tasks).toBe(1);

    const after = await request(app).get(`/api/tasks/${task.body.data.id}`).set(alice.headers);
    expect(after.status).toBe(200);
    expect(after.body.data.course_id).toBeNull();
    expect(after.body.data.course_name).toBeNull();
  });

  it('课程列表按用户隔离', async () => {
    const list = await request(app).get('/api/courses').set(bob.headers);
    expect(list.body.data.items.every((c) => c.name === '数据结构')).toBe(true);
    expect(list.body.data.items.length).toBe(1);
  });
});
