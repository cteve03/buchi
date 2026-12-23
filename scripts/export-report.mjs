import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const materialDir = path.join(root, '提交材料');
const imageDir = path.join(materialDir, 'images');
const reportPath = path.join(materialDir, '实验报告-阅读版.md');
const plainPath = path.join(materialDir, '实验报告-提交正文.txt');
const summaryPath = path.join(materialDir, '结果分析与心得.txt');

fs.mkdirSync(imageDir, { recursive: true });

const imageMap = {
  '图1-四层架构图': 'architecture.png',
  '图2-核心数据流': 'dataflow.png',
  '图3-E-R图': 'er-diagram.png',
  '图4-Issue看板': 'issue-board.png',
  '图5-登录页': 'login.png',
  '图6-任务清单': 'dashboard.png',
  '图7-新建任务弹窗': 'task-modal.png',
  '图8-已完成视图': 'completed.png',
  '图9-课程管理': 'courses.png',
  '图10-手机首屏': 'mobile-top.png',
  '图11-手机任务列表': 'mobile-list.png',
};

for (const [alt, source] of Object.entries(imageMap)) {
  const from = path.join(root, 'docs', 'images', source);
  if (!fs.existsSync(from)) {
    console.warn(`[warn] missing image: ${from}`);
    continue;
  }
  fs.copyFileSync(from, path.join(imageDir, `${alt}.png`));
}

let markdown = fs.readFileSync(reportPath, 'utf8');

const plain = markdown
  .replace(/!\[([^\]]+)\]\([^)]+\)/g, (_m, alt) => `【此处插入${alt}（文件：提交材料/images/${alt}.png）】`)
  .replace(/^#{1,6}\s*/gm, '')
  .replace(/\*\*/g, '')
  .replace(/`/g, '')
  .replace(/^>\s?/gm, '')
  .replace(/^---\s*$/gm, '')
  .replace(/^```[a-zA-Z0-9]*\s*$/gm, '')
  .split(/\r?\n/)
  .map((line) => line.trimEnd())
  .join('\r\n')
  .replace(/(\r\n){3,}/g, '\r\n\r\n');

fs.writeFileSync(plainPath, plain, 'utf8');

const summaryMatch = markdown.match(/## 十、实验总结与心得\s*([\s\S]*?)## 十一、/);
if (summaryMatch) {
  const summary = summaryMatch[1]
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .trim();
  fs.writeFileSync(summaryPath, summary + '\r\n', 'utf8');
  console.log(`summary chars: ${summary.length} (target 100-500)`);
}

console.log(`images copied: ${Object.keys(imageMap).length}`);
console.log(`markdown chars: ${markdown.length}`);
console.log(`plain text chars: ${plain.length} (platform limit 20000)`);
if (plain.length > 20000) {
  console.error('[error] 提交正文超过 20000 字符，请先精简。');
  process.exitCode = 1;
}
if (markdown.length > 20000) {
  console.warn('[warn] 阅读版 Markdown 超过 20000 字符（平台只限制提交正文）。');
}
