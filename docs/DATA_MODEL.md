# 不迟交 · 数据模型与 E-R 设计

![E-R 图](images/er-diagram.png)

## 1. 实体与关系

- **users**：一个用户拥有 0..N 门课程、0..N 个任务。
- **courses**：一门课程属于一个用户；同一用户下课程名唯一。
- **tasks**：一个任务属于一个用户；可以选择性关联一门课程。
- 关系：
  - users 1 ── N courses（`courses.user_id → users.id`，删除用户级联删除课程）
  - users 1 ── N tasks（`tasks.user_id → users.id`，删除用户级联删除任务）
  - courses 1 ── N tasks（`tasks.course_id → courses.id`，可空；删除课程时置空，不删任务）

## 2. 关系模式

```
users(id PK, username UNIQUE NOCASE, password_hash, created_at)
courses(id PK, user_id FK→users.id, name, teacher, term, created_at,
        UNIQUE(user_id, name))
tasks(id PK, user_id FK→users.id, course_id FK→courses.id NULL, title, type,
      due_at, note, status, completed_at NULL, created_at)
```

- 所有时间字段为 `TEXT`，存 UTC ISO-8601 字符串（如 `2026-12-25T15:59:00.000Z`）。SQLite 没有原生日期类型，统一字符串格式便于比较和排序。
- `username`、`courses.name` 使用 `COLLATE NOCASE`，用户名和同账号课程名忽略大小写唯一。
- `status` 与 `type` 使用 `CHECK` 约束，避免写入非法枚举。
- 外键 `foreign_keys = ON`；数据库连接启动时开启；`user_id` 与 `course_id` 的删除行为分别为 CASCADE 与 SET NULL。

## 3. 建表语句

```sql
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
```

## 4. 字段说明

### users

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | INTEGER | PK AUTOINCREMENT | 用户编号 |
| username | TEXT | NOT NULL, UNIQUE, NOCASE | 2-20 位字母、数字、下划线或汉字 |
| password_hash | TEXT | NOT NULL | bcrypt 哈希；不返回给前端 |
| created_at | TEXT | NOT NULL | UTC ISO-8601 |

### courses

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | INTEGER | PK AUTOINCREMENT | 课程编号 |
| user_id | INTEGER | NOT NULL, FK→users.id, ON DELETE CASCADE | 所属用户 |
| name | TEXT | NOT NULL, NOCASE | 1-40 字；同一用户下唯一 |
| teacher | TEXT | NOT NULL DEFAULT '' | 最多 40 字 |
| term | TEXT | NOT NULL DEFAULT '' | 最多 20 字 |
| created_at | TEXT | NOT NULL | UTC ISO-8601 |

### tasks

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | INTEGER | PK AUTOINCREMENT | 任务编号 |
| user_id | INTEGER | NOT NULL, FK→users.id, ON DELETE CASCADE | 所属用户 |
| course_id | INTEGER | NULL, FK→courses.id, ON DELETE SET NULL | 可为空（未分类） |
| title | TEXT | NOT NULL | 1-80 字 |
| type | TEXT | NOT NULL, CHECK(homework/experiment/exam/other) | 任务类型 |
| due_at | TEXT | NOT NULL | 截止时间 UTC ISO-8601 |
| note | TEXT | NOT NULL DEFAULT '' | 最多 500 字 |
| status | TEXT | NOT NULL, CHECK(TODO/DONE), DEFAULT TODO | 状态 |
| completed_at | TEXT | NULL | 仅在 DONE 时有值 |
| created_at | TEXT | NOT NULL | UTC ISO-8601 |

## 5. 状态枚举（前后端一致）

```
TODO  ⇄  DONE
```

- 新建任务固定为 `TODO`，`completed_at = NULL`。
- 完成时写入 `completed_at = 当前时间`；取消完成时置 `NULL`。
- 重复完成保持幂等；不会因为重复调用清空完成时间。
- “逾期”不是状态，不落库：`status = TODO 且 due_at < now`。

## 6. 索引与查询

| 索引 | 支撑的查询 | 原因 |
|---|---|---|
| `idx_tasks_user_due (user_id, due_at)` | 首页按 `due_at` 排序、今日 / 7 天内范围 | 最常用的“我的任务按截止时间排”路径，最左前缀是 `user_id` |
| `idx_tasks_user_status (user_id, status)` | 未完成 / 已完成 / 统计 | 状态过滤与 `COUNT` 聚合 |
| `idx_courses_user (user_id)` | 我的课程 | 课程列表按用户过滤 |
| `UNIQUE(user_id, name)` | 课程重名检查 | 数据库层兜底，不依赖应用层 check-then-insert |

- 统计接口用一条聚合 SQL 计算 `total / todo / done / overdue / today / week`，避免多次查询。
- 任务列表使用 `LEFT JOIN courses` 返回 `course_name`，省去前端二次查询。
- 列表查询带分页（`LIMIT / OFFSET`），并返回 `total` 与 `total_pages`。
- 搜索通过 `LIKE ? ESCAPE '\'` 参数化执行，并将 `%`、`_` 转义，避免把用户输入当通配符。

## 7. 时间与时区

- 数据库存 UTC；接口传 UTC；只有前端按浏览器本地时区展示。
- 服务端计算“今日 / 7 天内”时用 `APP_TZ`（默认 `Asia/Shanghai`）的自然日边界：
  - 今日：`[当天 00:00, 次日 00:00)`
  - 7 天内：`[当天 00:00, 当天 00:00 + 7 天)`
- 前端 `datetime-local` 输入的是本地时间，提交前用 `new Date(value).toISOString()` 转成 UTC。
- 已用 `server/tests/time.test.js` 覆盖 UTC+8 与 UTC 的边界，用 `web/src/utils/time.test.js` 覆盖倒计时与跨年格式。

## 8. 演示数据

`server/src/seed.js` 在 `:memory:` 之外的数据库里写入：

- 1 个演示用户：`demo / demo1234`；
- 4 门课程：数据结构、操作系统、计算机网络、软件工程；
- 9 条任务：1 条已完成、2 条已逾期、今日到期 2 条、7 天内（未完成）6 条，覆盖作业 / 实验 / 考试 / 其他与未分类。

所有演示数据均为虚拟，姓名、课程、任务不对应真实个人。重置：

```powershell
npm run seed -- --reset
```

## 9. 数据安全与备份

- 数据库文件中不保存明文密码；密码哈希只用于登录校验。
- `server/data/app.db` 不入库；部署时位于本机；当前备份方式是复制该文件（建议停服后用 WAL 检查点，或用 `sqlite3 .backup`）。
- 免费隧道公开演示账号 `demo` 可能被访客修改数据；正式试用建议注册个人账号。下一迭代可增加“演示账号只读”或定时重置。
- 多用户协作、附件上传不在当前模型范围内，避免为未验证需求提前加表。
