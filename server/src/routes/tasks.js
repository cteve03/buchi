import { Router } from 'express';
import { ApiError, ok, parseId } from '../errors.js';
import { completeSchema, listQuerySchema, taskInputSchema } from '../schemas.js';
import { publicTask } from '../serializers.js';
import { requireAuth } from '../middleware/auth.js';
import { dayRange, nowDate, nowIso } from '../time.js';

const TASK_SELECT = `
  SELECT t.id, t.user_id, t.course_id, t.title, t.type, t.due_at, t.note,
         t.status, t.completed_at, t.created_at, c.name AS course_name
  FROM tasks t
  LEFT JOIN courses c ON c.id = t.course_id
`;

const SORTS = {
  due: 't.due_at ASC, t.id ASC',
  due_desc: 't.due_at DESC, t.id DESC',
  created: 't.created_at DESC, t.id DESC',
  title: 't.title COLLATE NOCASE ASC, t.id ASC',
};

function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

export function createTasksRouter(db, config) {
  const router = Router();
  router.use(requireAuth(db, config));

  const getTask = db.prepare(`${TASK_SELECT} WHERE t.id = ?`);
  const findCourse = db.prepare('SELECT id FROM courses WHERE id = ? AND user_id = ?');

  function loadOwned(req) {
    const id = parseId(req.params.id);
    const row = getTask.get(id);
    if (!row) throw new ApiError(404, '任务不存在');
    if (row.user_id !== req.user.id) throw new ApiError(403, '无权访问该任务');
    return row;
  }

  function assertCourse(userId, courseId) {
    if (courseId === null || courseId === undefined) return;
    if (!findCourse.get(courseId, userId)) {
      throw new ApiError(400, '所选课程不存在');
    }
  }

  router.get('/', (req, res) => {
    const query = listQuerySchema.parse(req.query);
    const now = nowDate(config);
    const range = dayRange(now, config.appTz);

    const where = ['t.user_id = ?'];
    const params = [req.user.id];

    if (query.status) {
      where.push('t.status = ?');
      params.push(query.status);
    }
    if (query.view === 'todo') {
      where.push("t.status = 'TODO'");
    } else if (query.view === 'done') {
      where.push("t.status = 'DONE'");
    } else if (query.view === 'overdue') {
      where.push("t.status = 'TODO' AND t.due_at < ?");
      params.push(now.toISOString());
    } else if (query.view === 'today') {
      where.push("t.status = 'TODO' AND t.due_at >= ? AND t.due_at < ?");
      params.push(range.start.toISOString(), range.end.toISOString());
    } else if (query.view === 'week') {
      where.push("t.status = 'TODO' AND t.due_at >= ? AND t.due_at < ?");
      params.push(range.start.toISOString(), range.weekEnd.toISOString());
    }

    if (query.course_id) {
      where.push('t.course_id = ?');
      params.push(query.course_id);
    }

    if (query.q) {
      const needle = `%${escapeLike(query.q)}%`;
      where.push(
        "(t.title LIKE ? ESCAPE '\\' OR t.note LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\')"
      );
      params.push(needle, needle, needle);
    }

    const whereSql = where.join(' AND ');
    const total = db
      .prepare(
        `SELECT COUNT(*) AS total FROM tasks t LEFT JOIN courses c ON c.id = t.course_id WHERE ${whereSql}`
      )
      .get(...params).total;

    const offset = (query.page - 1) * query.size;
    const rows = db
      .prepare(`${TASK_SELECT} WHERE ${whereSql} ORDER BY ${SORTS[query.sort]} LIMIT ? OFFSET ?`)
      .all(...params, query.size, offset);

    ok(res, {
      items: rows.map(publicTask),
      page: query.page,
      size: query.size,
      total,
      total_pages: Math.ceil(total / query.size),
      view: query.view,
      sort: query.sort,
    });
  });

  router.get('/:id', (req, res) => {
    const row = loadOwned(req);
    ok(res, publicTask(row));
  });

  router.post('/', (req, res) => {
    const input = taskInputSchema.parse(req.body ?? {});
    assertCourse(req.user.id, input.course_id ?? null);

    const info = db
      .prepare(
        `INSERT INTO tasks (user_id, course_id, title, type, due_at, note, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'TODO', ?)`
      )
      .run(
        req.user.id,
        input.course_id ?? null,
        input.title,
        input.type,
        input.due_at,
        input.note,
        nowIso(config)
      );

    ok(res, publicTask(getTask.get(Number(info.lastInsertRowid))), 201);
  });

  router.put('/:id', (req, res) => {
    const existing = loadOwned(req);
    const input = taskInputSchema.parse(req.body ?? {});
    assertCourse(req.user.id, input.course_id ?? null);

    db.prepare(
      `UPDATE tasks
       SET course_id = ?, title = ?, type = ?, due_at = ?, note = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      input.course_id ?? null,
      input.title,
      input.type,
      input.due_at,
      input.note,
      existing.id,
      req.user.id
    );

    ok(res, publicTask(getTask.get(existing.id)));
  });

  router.patch('/:id/complete', (req, res) => {
    const existing = loadOwned(req);
    const input = completeSchema.parse(req.body ?? {});
    const now = nowDate(config);

    let nextStatus;
    if (input.completed === undefined) {
      nextStatus = existing.status === 'TODO' ? 'DONE' : 'TODO';
    } else {
      nextStatus = input.completed ? 'DONE' : 'TODO';
    }

    let completedAt;
    if (nextStatus === 'DONE') {
      completedAt = existing.status === 'DONE' ? existing.completed_at : nowIso(config, now);
    } else {
      completedAt = null;
    }

    db.prepare('UPDATE tasks SET status = ?, completed_at = ? WHERE id = ? AND user_id = ?').run(
      nextStatus,
      completedAt,
      existing.id,
      req.user.id
    );

    ok(res, publicTask(getTask.get(existing.id)));
  });

  router.delete('/:id', (req, res) => {
    const existing = loadOwned(req);
    db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(existing.id, req.user.id);
    ok(res, { id: existing.id });
  });

  return router;
}
