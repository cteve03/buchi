import { Router } from 'express';
import { ok } from '../errors.js';
import { requireAuth } from '../middleware/auth.js';
import { dayRange, nowDate } from '../time.js';

export function createStatsRouter(db, config) {
  const router = Router();
  router.use(requireAuth(db, config));

  const summary = db.prepare(`
    SELECT
      COUNT(*) AS total,
      COALESCE(SUM(CASE WHEN status = 'TODO' THEN 1 ELSE 0 END), 0) AS todo,
      COALESCE(SUM(CASE WHEN status = 'DONE' THEN 1 ELSE 0 END), 0) AS done,
      COALESCE(SUM(CASE WHEN status = 'TODO' AND due_at < @now THEN 1 ELSE 0 END), 0) AS overdue,
      COALESCE(SUM(CASE WHEN status = 'TODO' AND due_at >= @dayStart AND due_at < @dayEnd THEN 1 ELSE 0 END), 0) AS today,
      COALESCE(SUM(CASE WHEN status = 'TODO' AND due_at >= @dayStart AND due_at < @weekEnd THEN 1 ELSE 0 END), 0) AS week
    FROM tasks
    WHERE user_id = @userId
  `);

  router.get('/summary', (req, res) => {
    const now = nowDate(config);
    const range = dayRange(now, config.appTz);
    const row = summary.get({
      userId: req.user.id,
      now: now.toISOString(),
      dayStart: range.start.toISOString(),
      dayEnd: range.end.toISOString(),
      weekEnd: range.weekEnd.toISOString(),
    });

    ok(res, {
      ...row,
      generated_at: now.toISOString(),
      timezone: config.appTz,
    });
  });

  return router;
}
