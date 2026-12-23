-- 不迟交 · 数据层结构（SQLite）
-- 约定：时间一律存 UTC ISO-8601 字符串（如 2026-12-23T15:59:00.000Z），
-- 展示时由前端按浏览器本地时区格式化；"逾期"不落库，由 due_at 与当前时间比较得出。

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS courses (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL COLLATE NOCASE,
  teacher    TEXT NOT NULL DEFAULT '',
  term       TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (user_id, name)
);

CREATE TABLE IF NOT EXISTS tasks (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id    INTEGER REFERENCES courses(id) ON DELETE SET NULL,
  title        TEXT NOT NULL,
  type         TEXT NOT NULL DEFAULT 'homework'
               CHECK (type IN ('homework', 'experiment', 'exam', 'other')),
  due_at       TEXT NOT NULL,
  note         TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'TODO' CHECK (status IN ('TODO', 'DONE')),
  completed_at TEXT,
  created_at   TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tasks_user_due ON tasks (user_id, due_at);
CREATE INDEX IF NOT EXISTS idx_tasks_user_status ON tasks (user_id, status);
CREATE INDEX IF NOT EXISTS idx_courses_user ON courses (user_id);
