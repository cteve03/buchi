import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'docs', 'images');
fs.mkdirSync(outDir, { recursive: true });

const PUBLIC_BASE = 'https://api.u2550898.nyat.app:37974/buchi';
const DEMO = { username: 'demo', password: 'demo1234' };

const browser = await chromium.launch({ channel: 'msedge', headless: true });

async function newPage(viewport, { scale = 1 } = {}) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: scale,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
  });
  const page = await context.newPage();
  return { context, page };
}

async function loginDemo(page) {
  await page.goto(`${PUBLIC_BASE}/login`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '填入演示账号' }).click();
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await page.waitForURL('**/buchi/', { timeout: 20000 });
  await page.waitForLoadState('networkidle');
  await page.locator('.hero-title').waitFor();
}

async function waitToastGone(page) {
  await page.waitForTimeout(3800);
}

async function captureHtml(htmlFile, imageFile, { width, height, scale = 1.5 }) {
  const { context, page } = await newPage({ width, height }, { scale });
  await page.goto(pathToFileURL(path.join(root, htmlFile)).href, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, imageFile), fullPage: true });
  await context.close();
  console.log(`captured ${imageFile}`);
}

// 1. 架构图、数据流图、E-R 图、Issue 看板
await captureHtml('docs/diagrams/architecture.html', 'architecture.png', { width: 1600, height: 1000 });
await captureHtml('docs/diagrams/dataflow.html', 'dataflow.png', { width: 1600, height: 1000 });
await captureHtml('docs/diagrams/er-diagram.html', 'er-diagram.png', { width: 1600, height: 1000 });
await captureHtml('docs/issue-board.html', 'issue-board.png', { width: 1600, height: 1000 });

// 2. 桌面端：登录页
{
  const { context, page } = await newPage({ width: 1440, height: 1000 });
  await page.goto(`${PUBLIC_BASE}/login`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, 'login.png') });
  await context.close();
  console.log('captured login.png');
}

// 3. 桌面端：任务清单、已完成视图、新建任务弹窗、课程管理
{
  const { context, page } = await newPage({ width: 1440, height: 1000 });
  await loginDemo(page);
  await waitToastGone(page);
  await page.screenshot({ path: path.join(outDir, 'dashboard.png') });
  console.log('captured dashboard.png');

  await page.locator('.tab-chip').filter({ hasText: '已完成' }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(outDir, 'completed.png') });
  console.log('captured completed.png');

  await page.locator('.tab-chip').filter({ hasText: '未完成' }).click();
  await page.waitForTimeout(600);
  await page.locator('.hero-add').click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  await dialog.getByLabel('任务标题').fill('第 7 章作业');
  await dialog.getByLabel('所属课程').selectOption({ label: '数据结构' });
  await dialog.getByRole('group', { name: '任务类型' }).getByRole('button', { name: '作业', exact: true }).click();
  await dialog.getByLabel('备注').fill('演示：新建任务弹窗，提交前会先校验');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, 'task-modal.png') });
  console.log('captured task-modal.png');
  await dialog.getByRole('button', { name: '取消' }).click();
  await page.waitForTimeout(300);

  await page.getByRole('link', { name: '课程管理' }).click();
  await page.waitForURL('**/buchi/courses');
  await page.locator('.course-name').first().waitFor({ timeout: 15000 });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, 'courses.png'), fullPage: true });
  console.log('captured courses.png');
  await context.close();
}

// 4. 手机端 375px：首屏 + 任务列表
{
  const { context, page } = await newPage({ width: 375, height: 812 }, { scale: 2 });
  await loginDemo(page);
  await waitToastGone(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(outDir, 'mobile-top.png') });
  console.log('captured mobile-top.png');

  await page.evaluate(() => {
    const el = document.querySelector('.task-list');
    if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 120);
  });
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(outDir, 'mobile-list.png') });
  console.log('captured mobile-list.png');
  await context.close();
}

await browser.close();
console.log('done');
