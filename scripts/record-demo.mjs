import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rawDir = path.join(root, 'docs', 'video-raw');
const outMp4 = path.join(root, '提交材料', '演示视频-不迟交.mp4');
const publicCopy = path.join(root, 'web', 'public', 'demo.mp4');
fs.mkdirSync(rawDir, { recursive: true });
fs.mkdirSync(path.dirname(outMp4), { recursive: true });
fs.mkdirSync(path.dirname(publicCopy), { recursive: true });
for (const f of fs.readdirSync(rawDir)) fs.rmSync(path.join(rawDir, f), { force: true });

const PUBLIC_BASE = 'https://api.u2550898.nyat.app:37974/buchi';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  recordVideo: { dir: rawDir, size: { width: 1280, height: 800 } },
  locale: 'zh-CN',
  timezoneId: 'Asia/Shanghai',
});
const page = await context.newPage();

const sleep = (ms) => page.waitForTimeout(ms);

async function caption(step, text, sub = '') {
  await page.evaluate(
    ({ step, text, sub }) => {
      let el = document.getElementById('demo-caption');
      if (!el) {
        el = document.createElement('div');
        el.id = 'demo-caption';
        const style = document.createElement('style');
        style.textContent = `
          #demo-caption {
            position: fixed; left: 26px; bottom: 24px; z-index: 9998; max-width: 880px;
            padding: 15px 20px; border-radius: 16px; background: rgba(24, 32, 34, 0.92);
            color: #f7f2e9; font-family: "Microsoft YaHei", "PingFang SC", sans-serif;
            box-shadow: 0 18px 44px rgba(0, 0, 0, 0.3);
          }
          #demo-caption .step {
            display: inline-block; margin-bottom: 6px; padding: 2px 9px; border-radius: 999px;
            background: rgba(224, 122, 63, 0.24); color: #ffb48f; font-size: 12px; font-weight: 700;
            letter-spacing: 0.04em;
          }
          #demo-caption .text { font-size: 19px; line-height: 1.5; font-weight: 700; }
          #demo-caption .sub { margin-top: 4px; font-size: 13px; line-height: 1.5; color: rgba(247, 242, 233, 0.66); }
        `;
        document.head.appendChild(style);
        document.body.appendChild(el);
      }
      el.innerHTML = `<span class="step">${step}</span><div class="text">${text}</div><div class="sub">${sub}</div>`;
    },
    { step, text, sub }
  );
}

async function outro() {
  await page.evaluate(() => {
    const el = document.createElement('div');
    el.id = 'demo-outro';
    el.innerHTML = `
      <div class="k">THANK YOU</div>
      <h1>不迟交</h1>
      <p class="lead">打开就能看到最近要交什么、还剩几天。</p>
      <div class="facts">
        <div><b>74 / 74</b><span>接口 + 组件 + E2E 测试通过</span></div>
        <div><b>4 / 5</b><span>本人真实试用满意度</span></div>
        <div><b>/buchi/</b><span>共享隧道子路径部署</span></div>
      </div>
      <p class="url">https://api.u2550898.nyat.app:37974/buchi/</p>
    `;
    Object.assign(el.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '99999',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-start',
      justifyContent: 'center',
      padding: '80px 110px',
      background:
        'radial-gradient(720px 380px at 86% 10%, rgba(224,122,63,.24), transparent 62%), radial-gradient(600px 380px at 0% 100%, rgba(31,95,87,.5), transparent 62%), #1d2b2e',
      color: '#f7f2e9',
      fontFamily: '"Microsoft YaHei", "PingFang SC", sans-serif',
    });
    const style = document.createElement('style');
    style.textContent = `
      #demo-outro .k { color: #e98b57; font-size: 14px; font-weight: 800; letter-spacing: .22em; }
      #demo-outro h1 { margin: 16px 0 6px; font-size: 76px; line-height: 1.08; letter-spacing: .04em; }
      #demo-outro .lead { margin: 0 0 38px; color: rgba(247,242,233,.72); font-size: 22px; }
      #demo-outro .facts { display: flex; gap: 46px; margin-bottom: 34px; }
      #demo-outro .facts div { display: flex; flex-direction: column; gap: 4px; }
      #demo-outro .facts b { color: #fffdf8; font-size: 34px; line-height: 1; }
      #demo-outro .facts span { color: rgba(247,242,233,.55); font-size: 14px; }
      #demo-outro .url { color: rgba(247,242,233,.5); font-family: Consolas, monospace; font-size: 15px; }
      #demo-caption { display: none; }
    `;
    document.head.appendChild(style);
    document.body.appendChild(el);
  });
}

try {
  await page.goto(`${PUBLIC_BASE}/login`, { waitUntil: 'networkidle' });

  await caption('01 / 08', '公网访问：一条 HTTPS 隧道，子路径 /buchi/', 'https://api.u2550898.nyat.app:37974/buchi/');
  await sleep(3200);

  await page.getByRole('button', { name: '填入演示账号' }).click();
  await caption('02 / 08', '演示账号一键填入：demo / demo1234', '登录后数据只属于当前账号；密码使用 bcrypt 哈希保存。');
  await sleep(1800);

  await page.getByRole('button', { name: '登录', exact: true }).click();
  await page.waitForURL('**/buchi/', { timeout: 20000 });
  await page.waitForLoadState('networkidle');
  await page.locator('.task-card').first().waitFor();
  await sleep(4200);

  await caption('03 / 08', '一屏看全：未完成 8 · 逾期 2 · 今日到期 2 · 7 天内 6', '统计卡片与视图使用同一口径；逾期任务标红并显示“已逾期 N 天”。');
  await page.locator('.stat-card').nth(1).hover();
  await sleep(3200);

  await caption('04 / 08', '按截止时间自动排序，每条都有倒计时', '截止时间存 UTC，页面按本地时区展示；已完成任务不再标逾期。');
  await page.locator('.task-card').nth(1).hover();
  await sleep(2200);

  await page.getByLabel('搜索任务').fill('网络');
  await caption('05 / 08', '按关键字 / 课程筛选，结果实时更新', '搜索覆盖标题、备注、课程名；支持课程下拉与几种视图切换。');
  await sleep(2000);
  await page.getByRole('button', { name: '清除搜索' }).click();
  await page.getByLabel('按课程筛选').selectOption({ label: '数据结构' });
  await sleep(1800);
  await page.getByRole('button', { name: '重置筛选' }).click();
  await sleep(900);

  await page.locator('.hero-add').click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  await dialog.getByLabel('任务标题').fill('演示：第 7 章作业');
  await dialog.getByLabel('所属课程').selectOption({ label: '数据结构' });
  await dialog.getByRole('group', { name: '任务类型' }).getByRole('button', { name: '作业', exact: true }).click();
  await dialog.getByLabel('备注').fill('演示视频：添加后马上标记完成并删除');
  await caption('06 / 08', '新建任务：10 秒填完，本地时间自动转 UTC', '空标题、非法时间会在提交前拦下；允许补交已经过了截止时间的任务。');
  await sleep(2400);
  await dialog.getByRole('button', { name: '添加任务' }).click();
  await page.locator('.modal-panel').waitFor({ state: 'hidden' });
  await sleep(1800);

  const newCard = page.locator('.task-card').filter({ hasText: '演示：第 7 章作业' });
  await newCard.getByRole('button', { name: /标记为完成/ }).click();
  await page.locator('.tab-chip').filter({ hasText: '已完成' }).click();
  await caption('07 / 08', '标记完成：状态、completed_at 与统计同步', '完成后任务进入“已完成”；再点一次可以恢复；重复完成保持幂等。');
  await sleep(2600);

  const doneCard = page.locator('.task-card').filter({ hasText: '演示：第 7 章作业' });
  await doneCard.hover();
  await doneCard.getByRole('button', { name: '删除任务' }).click();
  const confirm = page.getByRole('dialog');
  await confirm.waitFor();
  await confirm.getByRole('button', { name: '删除', exact: true }).click();
  await page.locator('.modal-panel').waitFor({ state: 'hidden' });
  await sleep(1200);

  await page.getByRole('link', { name: '课程管理' }).click();
  await page.locator('.course-name').first().waitFor();
  await caption('08 / 08', '课程管理：按课程归类；删除课程只把任务变成未分类', '同一账号课程名唯一；任务不会被级联删除。');
  await sleep(3200);

  await outro();
  await sleep(6000);
} finally {
  await context.close();
  await browser.close();
}

const webm = fs
  .readdirSync(rawDir)
  .filter((f) => f.endsWith('.webm'))
  .map((f) => path.join(rawDir, f))
  .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
if (!webm) throw new Error('没有找到录制的 webm 文件');

const ffmpegCandidates = [
  process.env.FFMPEG_PATH,
  path.join(root, 'tools', 'ffmpeg.exe'),
  'ffmpeg',
  'C:\\Users\\Cteve\\Desktop\\电脑维护\\pianotile2\\_tools\\ffmpeg.exe',
].filter(Boolean);
let converted = false;
for (const ffmpeg of ffmpegCandidates) {
  const result = spawnSync(
    ffmpeg,
    [
      '-y',
      '-i',
      webm,
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '23',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      outMp4,
    ],
    { stdio: 'inherit' }
  );
  if (result.status === 0) {
    converted = true;
    break;
  }
  console.warn(`[demo] ffmpeg 候选不可用：${ffmpeg}`);
}
if (!converted) throw new Error('ffmpeg 转换失败，请设置 FFMPEG_PATH');

fs.copyFileSync(outMp4, publicCopy);
fs.rmSync(webm, { force: true });
console.log(`demo video: ${outMp4}`);
console.log(`public copy: ${publicCopy}`);
