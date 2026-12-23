import { Router } from 'express';
import { ApiError, ok, parseId } from '../errors.js';
import { courseInputSchema } from '../schemas.js';
import { publicCourse } from '../serializers.js';
import { requireAuth } from '../middleware/auth.js';
import { nowIso } from '../time.js';

const COURSE_SELECT = `
  SELECT c.id, c.user_id, c.name, c.teacher, c.term, c.created_at,
         (SELECT COUNT(*) FROM tasks t WHERE t.course_id = c.id AND t.user_id = c.user_id) AS task_count,
         (SELECT COUNT(*) FROM tasks t WHERE t.course_id = c.id AND t.user_id = c.user_id AND t.status = 'TODO') AS todo_count
  FROM courses c
`;

export function createCoursesRouter(db, config) {
  const router = Router();
  router.use(requireAuth(db, config));

  const listCourses = db.prepare(`${COURSE_SELECT} WHERE c.user_id = ? ORDER BY c.id ASC`);
  const getCourse = db.prepare(`${COURSE_SELECT} WHERE c.id = ?`);
  const findTaskCount = db.prepare(
    'SELECT COUNT(*) AS total FROM tasks WHERE course_id = ? AND user_id = ?'
  );

  function loadOwned(req) {
    const id = parseId(req.params.id);
    const row = getCourse.get(id);
    if (!row) throw new ApiError(404, '课程不存在');
    if (row.user_id !== req.user.id) throw new ApiError(403, '无权操作该课程');
    return row;
  }

  function assertNameFree(userId, name, exceptId = 0) {
    const row = db
      .prepare('SELECT id FROM courses WHERE user_id = ? AND name = ? AND id <> ?')
      .get(userId, name, exceptId);
    if (row) throw new ApiError(409, '同名的课程已存在');
  }

  router.get('/', (req, res) => {
    const rows = listCourses.all(req.user.id);
    ok(res, { items: rows.map(publicCourse) });
  });

  router.post('/', (req, res) => {
    const input = courseInputSchema.parse(req.body ?? {});
    assertNameFree(req.user.id, input.name);
    let id;
    try {
      const info = db
        .prepare('INSERT INTO courses (user_id, name, teacher, term, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(req.user.id, input.name, input.teacher, input.term, nowIso(config));
      id = Number(info.lastInsertRowid);
    } catch (err) {
      if (String(err?.code || '').includes('SQLITE_CONSTRAINT')) {
        throw new ApiError(409, '同名的课程已存在');
      }
      throw err;
    }
    ok(res, publicCourse(getCourse.get(id)), 201);
  });

  router.put('/:id', (req, res) => {
    const existing = loadOwned(req);
    const input = courseInputSchema.parse(req.body ?? {});
    assertNameFree(req.user.id, input.name, existing.id);
    try {
      db.prepare('UPDATE courses SET name = ?, teacher = ?, term = ? WHERE id = ? AND user_id = ?').run(
        input.name,
        input.teacher,
        input.term,
        existing.id,
        req.user.id
      );
    } catch (err) {
      if (String(err?.code || '').includes('SQLITE_CONSTRAINT')) {
        throw new ApiError(409, '同名的课程已存在');
      }
      throw err;
    }
    ok(res, publicCourse(getCourse.get(existing.id)));
  });

  router.delete('/:id', (req, res) => {
    const existing = loadOwned(req);
    const detached = findTaskCount.get(existing.id, req.user.id).total;
    db.prepare('DELETE FROM courses WHERE id = ? AND user_id = ?').run(existing.id, req.user.id);
    ok(res, { id: existing.id, detached_tasks: detached });
  });

  return router;
}
