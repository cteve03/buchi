import { openDb } from './db.js';
import { config } from './config.js';
import { hashPassword } from './security.js';
import { zonedDateTime } from './time.js';

const DEMO_USERNAME = 'demo';
const DEMO_PASSWORD = 'demo1234';
const reset = process.argv.includes('--reset') || process.env.SEED_RESET === '1';

const db = openDb(config.dbPath);

const upsertOrExit = () => {
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(DEMO_USERNAME);
  if (existing && !reset) {
    console.log(`演示账号 ${DEMO_USERNAME} 已存在；如需重置请执行：npm run seed -- --reset`);
    process.exit(0);
  }
  if (existing && reset) {
    db.prepare('DELETE FROM users WHERE id = ?').run(existing.id);
    console.log('已清除旧的演示账号及数据。');
  }
};

upsertOrExit();

const now = new Date();
const tz = config.appTz;
const day = (offset, hour = 23, minute = 59) => zonedDateTime(now, tz, offset, hour, minute).toISOString();

const passwordHash = await hashPassword(DEMO_PASSWORD, config.bcryptRounds);

const seed = db.transaction(() => {
  const userInfo = db
    .prepare('INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)')
    .run(DEMO_USERNAME, passwordHash, now.toISOString());
  const userId = Number(userInfo.lastInsertRowid);

  const courseRows = [
    ['数据结构', '王老师', '2026 秋'],
    ['操作系统', '李老师', '2026 秋'],
    ['计算机网络', '陈老师', '2026 秋'],
    ['软件工程', '林老师', '2026 秋'],
  ];
  const courseIds = {};
  const insertCourse = db.prepare(
    'INSERT INTO courses (user_id, name, teacher, term, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  for (const [name, teacher, term] of courseRows) {
    const info = insertCourse.run(userId, name, teacher, term, now.toISOString());
    courseIds[name] = Number(info.lastInsertRowid);
  }

  const tasks = [
    {
      course: '数据结构',
      title: '第 4 章作业',
      type: 'homework',
      due_at: day(-4),
      note: '已提交。',
      status: 'DONE',
      completed_at: day(-3, 20, 30),
    },
    {
      course: '操作系统',
      title: '实验三：进程调度实验报告',
      type: 'experiment',
      due_at: day(-2),
      note: '上传实验报告 PDF 与源码，别忘附运行截图。',
    },
    {
      course: '数据结构',
      title: '第 5 章课后习题',
      type: 'homework',
      due_at: new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString(),
      note: '第 3、5、7 题需要手写推导过程。',
    },
    {
      course: '计算机网络',
      title: '实验：Wireshark 抓包分析',
      type: 'experiment',
      due_at: day(0),
      note: '抓取一次 TCP 三次握手，写 1 页分析。',
    },
    {
      course: '数据结构',
      title: '第 6 章作业',
      type: 'homework',
      due_at: day(1),
      note: '图的遍历两道编程题。',
    },
    {
      course: '软件工程',
      title: '小组汇报 PPT',
      type: 'homework',
      due_at: day(3, 18, 0),
      note: '分工：需求分析、架构图、演示脚本。',
    },
    {
      course: '计算机网络',
      title: '期中测验',
      type: 'exam',
      due_at: day(6, 10, 0),
      note: '闭卷，范围第 1-5 章。',
    },
    {
      course: '操作系统',
      title: '课程设计开题报告',
      type: 'homework',
      due_at: day(10),
      note: '先写清选题、分工和进度安排。',
    },
    {
      course: null,
      title: '实验室安全考试',
      type: 'other',
      due_at: day(2, 20, 0),
      note: '在线考试，80 分及格。',
    },
  ];

  const insertTask = db.prepare(
    `INSERT INTO tasks (user_id, course_id, title, type, due_at, note, status, completed_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const t of tasks) {
    insertTask.run(
      userId,
      t.course ? courseIds[t.course] : null,
      t.title,
      t.type,
      t.due_at,
      t.note,
      t.status || 'TODO',
      t.completed_at || null,
      now.toISOString()
    );
  }

  return { userId, courseCount: courseRows.length, taskCount: tasks.length };
});

const result = seed();
const todo = db
  .prepare("SELECT COUNT(*) AS n FROM tasks WHERE user_id = ? AND status = 'TODO'")
  .get(result.userId).n;

console.log(`演示数据已写入：${config.dbPath}`);
console.log(`  课程 ${result.courseCount} 门，任务 ${result.taskCount} 条（未完成 ${todo} 条）`);
console.log(`  演示账号：${DEMO_USERNAME} / ${DEMO_PASSWORD}`);
db.close();
