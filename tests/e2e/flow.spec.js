import { expect, test } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const username = `e2e_${Date.now().toString(36).slice(-8)}`;
const password = 'secret123';

const pad2 = (n) => String(n).padStart(2, '0');
const toLocalInput = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

async function login(page) {
  await page.goto('/login');
  await page.getByLabel('用户名').fill(username);
  await page.getByLabel('密码', { exact: true }).fill(password);
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL('/');
  await expect(page.locator('.hero-title')).toContainText(username);
}

const tab = (page, name) => page.locator('.tab-chip').filter({ hasText: name });
const statValue = (page, label) =>
  page.locator('.stat-card').filter({ hasText: label }).locator('.stat-value');

async function addCourse(page, name, teacher = '', term = '') {
  await page.locator('.page-heading').getByRole('button', { name: '新增课程' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('课程名').fill(name);
  if (teacher) await dialog.getByLabel('教师').fill(teacher);
  if (term) await dialog.getByLabel('学期').fill(term);
  await dialog.getByRole('button', { name: '添加课程' }).click();
  await expect(page.locator('.modal-panel')).toBeHidden();
  await expect(page.locator('.course-card').filter({ hasText: name })).toBeVisible();
}

async function addTask(page, { title, course, type, due, note }) {
  await page.locator('.hero-add').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('任务标题').fill(title);
  await dialog.getByLabel('所属课程').selectOption({ label: course });
  await dialog.getByRole('group', { name: '任务类型' }).getByRole('button', { name: type, exact: true }).click();
  await dialog.getByLabel('截止时间').fill(due);
  if (note) await dialog.getByLabel('备注').fill(note);
  await dialog.getByRole('button', { name: '添加任务' }).click();
  await expect(page.locator('.modal-panel')).toBeHidden();
  await expect(page.locator('.task-card').filter({ hasText: title })).toBeVisible();
}

test('游客被拦截，完成注册并看到空清单', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('tab', { name: '登录' })).toBeVisible();

  await page.getByRole('tab', { name: '注册' }).click();
  await page.getByLabel('用户名').fill(username);
  await page.getByLabel('密码', { exact: true }).fill(password);
  await page.getByLabel('确认密码').fill('wrong-password');
  await page.getByRole('button', { name: '注册并开始' }).click();
  await expect(page.locator('.form-alert')).toContainText('两次输入的密码不一致');

  await page.getByLabel('确认密码').fill(password);
  await page.getByRole('button', { name: '注册并开始' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.locator('.hero-title')).toContainText(username);
  await expect(page.getByText('还没有待办任务')).toBeVisible();
});

test('密码错误提示明确，正确密码可以登录', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('用户名').fill(username);
  await page.getByLabel('密码', { exact: true }).fill('wrong-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page.locator('.form-alert')).toContainText('用户名或密码不正确');

  await page.getByLabel('密码', { exact: true }).fill(password);
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL('/');
  await expect(page.locator('.hero-title')).toContainText(username);
});

test('课程与任务完整主链路：增删改查、筛选、完成与课程删除置空', async ({ page }) => {
  await login(page);
  await expect(page.getByText('还没有待办任务')).toBeVisible();

  // 课程管理：新增 3 门课，编辑其中 1 门
  await page.getByRole('link', { name: '课程管理' }).click();
  await expect(page).toHaveURL(/\/courses$/);
  await addCourse(page, '数据结构', '王老师', '2026 秋');
  await addCourse(page, '计算机网络', '陈老师', '2026 秋');
  await addCourse(page, '操作系统', '李老师', '2026 秋');

  const netCard = page.locator('.course-card').filter({ hasText: '计算机网络' });
  await netCard.getByRole('button', { name: '编辑课程' }).click();
  let dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: '编辑课程' })).toBeVisible();
  await dialog.getByLabel('教师').fill('陈老师（修订）');
  await dialog.getByLabel('学期').fill('2026 秋');
  await dialog.getByRole('button', { name: '保存修改' }).click();
  await expect(page.locator('.modal-panel')).toBeHidden();
  await expect(page.locator('.course-card').filter({ hasText: '计算机网络' })).toContainText('陈老师（修订）');

  // 回到任务清单，添加 3 个截止时间不同的任务
  await page.getByRole('link', { name: '返回任务清单' }).click();
  await expect(page).toHaveURL('/');

  const base = Date.now();
  await addTask(page, {
    title: '补交的实验报告',
    course: '操作系统',
    type: '实验',
    due: toLocalInput(base - 2 * DAY - 2 * HOUR),
    note: '忘记交了，尽快补上',
  });
  await addTask(page, {
    title: '计算机网络实验',
    course: '计算机网络',
    type: '实验',
    due: toLocalInput(base + 1 * DAY + 2 * HOUR),
    note: 'Wireshark 抓包',
  });
  await addTask(page, {
    title: '小组汇报 PPT',
    course: '数据结构',
    type: '作业',
    due: toLocalInput(base + 3 * DAY + 2 * HOUR),
    note: '分工：需求、架构、演示',
  });

  await expect(page.locator('.task-card')).toHaveCount(3);
  await expect(page.locator('.task-title')).toHaveText([
    '补交的实验报告',
    '计算机网络实验',
    '小组汇报 PPT',
  ]);
  await expect(page.locator('.task-card').nth(0).locator('.countdown-pill')).toHaveText('已逾期 2 天');
  await expect(page.locator('.task-card').nth(1).locator('.countdown-pill')).toHaveText('还有 1 天');
  await expect(page.locator('.task-card').nth(2).locator('.countdown-pill')).toHaveText('还有 3 天');

  await expect(statValue(page, '未完成')).toHaveText('3');
  await expect(statValue(page, '已逾期')).toHaveText('1');
  await expect(statValue(page, '7 天内')).toHaveText('2');

  // 按课程筛选
  await page.getByLabel('按课程筛选').selectOption({ label: '数据结构' });
  await expect(page.locator('.task-card')).toHaveCount(1);
  await expect(page.locator('.task-title')).toHaveText(['小组汇报 PPT']);
  await page.getByRole('button', { name: '重置筛选' }).click();
  await expect(page.locator('.task-card')).toHaveCount(3);

  // 关键字搜索
  await page.getByLabel('搜索任务').fill('网络');
  await expect(page.locator('.task-card')).toHaveCount(1);
  await expect(page.locator('.task-title')).toHaveText(['计算机网络实验']);
  await page.getByRole('button', { name: '清除搜索' }).click();
  await expect(page.locator('.task-card')).toHaveCount(3);

  // 视图筛选
  await tab(page, '今日到期').click();
  await expect(page.locator('.task-card')).toHaveCount(0);
  await expect(page.getByText('今天没有到期的任务')).toBeVisible();
  await tab(page, '7 天内').click();
  await expect(page.locator('.task-card')).toHaveCount(2);
  await tab(page, '已完成').click();
  await expect(page.locator('.task-card')).toHaveCount(0);
  await tab(page, '未完成').click();
  await expect(page.locator('.task-card')).toHaveCount(3);

  // 完成 / 取消完成
  await page.locator('.task-card').filter({ hasText: '补交的实验报告' }).getByRole('button', { name: /标记为完成/ }).click();
  await expect(page.locator('.task-card')).toHaveCount(2);
  await tab(page, '已完成').click();
  await expect(page.locator('.task-card')).toHaveCount(1);
  const doneCard = page.locator('.task-card').filter({ hasText: '补交的实验报告' });
  await expect(doneCard.locator('.countdown-pill')).toHaveText('已完成');
  await doneCard.getByRole('button', { name: /恢复为未完成/ }).click();
  await expect(page.locator('.task-card')).toHaveCount(0);
  await tab(page, '未完成').click();
  await expect(page.locator('.task-card')).toHaveCount(3);

  // 编辑任务
  const editCard = page.locator('.task-card').filter({ hasText: '计算机网络实验' });
  await editCard.hover();
  await editCard.getByRole('button', { name: '编辑任务' }).click();
  dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: '编辑任务' })).toBeVisible();
  await dialog.getByLabel('任务标题').fill('计算机网络实验（修订）');
  await dialog.getByLabel('备注').fill('已抓包，补充分析');
  await dialog.getByRole('button', { name: '保存修改' }).click();
  await expect(page.locator('.modal-panel')).toBeHidden();
  await expect(page.locator('.task-card').filter({ hasText: '计算机网络实验（修订）' })).toContainText('已抓包');

  // 删除任务
  const deleteCard = page.locator('.task-card').filter({ hasText: '小组汇报 PPT' });
  await deleteCard.hover();
  await deleteCard.getByRole('button', { name: '删除任务' }).click();
  dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('确定删除');
  await dialog.getByRole('button', { name: '删除', exact: true }).click();
  await expect(page.locator('.modal-panel')).toBeHidden();
  await expect(page.locator('.task-card')).toHaveCount(2);

  // 删除课程，其下任务保留并变为未分类
  await page.getByRole('link', { name: '课程管理' }).click();
  await expect(page).toHaveURL(/\/courses$/);
  const osCard = page.locator('.course-card').filter({ hasText: '操作系统' });
  await osCard.getByRole('button', { name: '删除课程' }).click();
  dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('1 项任务会变为未分类');
  await dialog.getByRole('button', { name: '删除课程', exact: true }).click();
  await expect(page.locator('.modal-panel')).toBeHidden();
  await expect(page.locator('.course-card').filter({ hasText: '操作系统' })).toHaveCount(0);

  await page.getByRole('link', { name: '任务清单', exact: true }).click();
  await expect(page).toHaveURL('/');
  await page.getByLabel('搜索任务').fill('补交');
  await expect(page.locator('.task-card')).toHaveCount(1);
  await expect(page.locator('.task-card').filter({ hasText: '补交的实验报告' })).toContainText('未分类');

  // 退出登录
  await page.getByRole('button', { name: '退出登录' }).click();
  await expect(page).toHaveURL(/\/login/);
});

test('重新登录后数据仍在，375px 手机宽度无横向滚动', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await login(page);
  await expect(page.locator('.task-card')).toHaveCount(2);
  await expect(page.locator('.task-card').filter({ hasText: '补交的实验报告' })).toContainText('未分类');

  const dashOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(dashOverflow).toBeLessThanOrEqual(1);

  await page.locator('.fab').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const modalOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(modalOverflow).toBeLessThanOrEqual(1);
  await dialog.getByRole('button', { name: '关闭弹窗' }).click();
  await expect(page.locator('.modal-panel')).toBeHidden();

  await page.getByRole('link', { name: '课程管理' }).click();
  await expect(page.getByRole('heading', { name: '课程管理' })).toBeVisible();
  const courseOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(courseOverflow).toBeLessThanOrEqual(1);
});
