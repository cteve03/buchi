import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docsDir = path.join(root, 'docs');
const data = JSON.parse(fs.readFileSync(path.join(docsDir, 'issues.json'), 'utf8'));

const columns = [
  { key: 'Backlog', title: 'Backlog', hint: '以后再说（P2）' },
  { key: 'To Do', title: 'To Do', hint: '已排期、未开始' },
  { key: 'In Progress', title: 'In Progress', hint: '正在做' },
  { key: 'Done', title: 'Done', hint: '已完成并验证' },
];

const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const priorityClass = (p) => String(p || 'P2').toLowerCase();

const cardsByStatus = Object.fromEntries(columns.map((c) => [c.key, []]));
for (const issue of data.issues) {
  const status = cardsByStatus[issue.status] ? issue.status : 'To Do';
  cardsByStatus[status].push(issue);
}

const labelHtml = (issue) => {
  const labels = (issue.labels || []).map((l) => `<span class="label">${escapeHtml(l)}</span>`).join('');
  return labels;
};

const cardsHtml = (issues) =>
  issues
    .map(
      (issue) => `
      <article class="card">
        <div class="card-head">
          <span class="issue-id">${escapeHtml(issue.id)}</span>
          <span class="priority ${priorityClass(issue.priority)}">${escapeHtml(issue.priority)}</span>
        </div>
        <h3>${escapeHtml(issue.title)}</h3>
        <div class="labels">${labelHtml(issue)}</div>
        <div class="card-foot">
          <span class="milestone">${escapeHtml(issue.milestone)}</span>
          ${issue.progress ? `<span class="progress">${escapeHtml(issue.progress)}</span>` : ''}
          <span class="assignee">${escapeHtml(data.assignee)}</span>
        </div>
      </article>`
    )
    .join('\n');

const counts = Object.fromEntries(columns.map((c) => [c.key, cardsByStatus[c.key].length]));
const doneCount = counts.Done;
const total = data.issues.length;

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(data.project)} · Issue 看板</title>
<style>
  :root {
    --paper: #f4efe5;
    --surface: #fffdf8;
    --ink: #1d2b2e;
    --muted: #6d7a7b;
    --line: #e3d8c4;
    --brand: #c2410c;
    --teal: #1f5f57;
    --teal-soft: #e1efeb;
    --amber: #a85a0a;
    --amber-soft: #fbeed6;
    --danger: #b42318;
    --danger-soft: #fde8e5;
    --green: #23724a;
    --green-soft: #e0f1e7;
    --purple: #7056b5;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: var(--paper); color: var(--ink); font-family: "Segoe UI Variable", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; }
  .board-page {
    width: 1540px;
    margin: 0 auto;
    padding: 34px 32px 28px;
    background:
      radial-gradient(800px 360px at 90% 0%, rgba(194, 65, 12, 0.09), transparent 62%),
      radial-gradient(700px 400px at 0% 100%, rgba(31, 95, 87, 0.08), transparent 62%),
      var(--paper);
  }
  .board-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 26px; }
  .eyebrow { margin: 0 0 8px; color: var(--brand); font-size: 12px; font-weight: 800; letter-spacing: 0.16em; }
  h1 { margin: 0; font-size: 34px; line-height: 1.2; letter-spacing: -0.02em; }
  .board-sub { margin: 9px 0 0; color: var(--muted); font-size: 14px; }
  .board-meta { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
  .meta-pill { padding: 9px 14px; border: 1px solid var(--line); border-radius: 999px; background: rgba(255, 253, 248, 0.8); color: var(--muted); font-size: 12.5px; font-weight: 650; }
  .meta-pill strong { color: var(--ink); }
  .board { display: grid; grid-template-columns: 0.9fr 0.95fr 1fr 1.9fr; gap: 18px; align-items: start; }
  .column[data-status="Done"] .column-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; }
  .column { border: 1px solid var(--line); border-radius: 18px; background: rgba(255, 253, 248, 0.72); box-shadow: 0 10px 28px rgba(44, 34, 20, 0.06); overflow: hidden; }
  .column-head { display: flex; align-items: center; justify-content: space-between; padding: 16px 16px 12px; border-bottom: 1px solid var(--line); }
  .column-title { display: flex; align-items: center; gap: 9px; font-size: 14px; font-weight: 800; }
  .column-dot { width: 9px; height: 9px; border-radius: 50%; background: var(--muted); }
  .column[data-status="Backlog"] .column-dot { background: var(--muted); }
  .column[data-status="To Do"] .column-dot { background: var(--amber); }
  .column[data-status="In Progress"] .column-dot { background: var(--purple); }
  .column[data-status="Done"] .column-dot { background: var(--green); }
  .column-count { padding: 2px 8px; border-radius: 999px; background: #efe7da; color: var(--ink); font-size: 12px; font-weight: 750; }
  .column-hint { padding: 10px 16px 0; color: var(--muted); font-size: 11.5px; }
  .column-cards { display: flex; flex-direction: column; gap: 10px; padding: 12px; }
  .card { padding: 13px 13px 11px; border: 1px solid var(--line); border-radius: 13px; background: var(--surface); box-shadow: 0 3px 10px rgba(44, 34, 20, 0.05); }
  .card-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 7px; }
  .issue-id { color: var(--muted); font-size: 11px; font-weight: 700; letter-spacing: 0.04em; }
  .priority { padding: 2px 7px; border-radius: 6px; font-size: 10.5px; font-weight: 800; }
  .priority.p0 { background: var(--danger-soft); color: var(--danger); }
  .priority.p1 { background: var(--amber-soft); color: var(--amber); }
  .priority.p2 { background: #ece6dc; color: #5b6363; }
  .card h3 { margin: 0 0 9px; font-size: 14px; line-height: 1.45; font-weight: 750; }
  .labels { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 11px; }
  .label { padding: 2px 7px; border-radius: 999px; background: #f1ebde; color: #53605f; font-size: 10.5px; font-weight: 650; }
  .card-foot { display: flex; align-items: center; gap: 7px; color: var(--muted); font-size: 10.5px; }
  .milestone { padding: 2px 6px; border-radius: 5px; background: #f5efe3; color: #6c5a42; font-weight: 700; }
  .progress { padding: 2px 7px; border-radius: 999px; background: #f0e8fb; color: var(--purple); font-weight: 800; }
  .assignee { margin-left: auto; font-weight: 650; }
  .board-foot { display: flex; justify-content: space-between; margin-top: 20px; color: var(--muted); font-size: 12px; }
  .legend { display: flex; gap: 14px; align-items: center; }
  .legend span { display: inline-flex; align-items: center; gap: 5px; }
  .legend i { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
</style>
</head>
<body>
  <main class="board-page">
    <header class="board-head">
      <div>
        <p class="eyebrow">ISSUE BOARD · v1.0.0</p>
        <h1>${escapeHtml(data.project)}</h1>
        <p class="board-sub">从 P0 用户故事拆到可执行任务卡，按优先级与状态追踪；生成日期 ${escapeHtml(data.generatedAt)}。</p>
      </div>
      <div class="board-meta">
        <span class="meta-pill">负责人 <strong>${escapeHtml(data.assignee)}</strong></span>
        <span class="meta-pill">已完成 <strong>${doneCount} / ${total}</strong></span>
        <span class="meta-pill">进行中 <strong>${counts['In Progress']}</strong></span>
      </div>
    </header>

    <section class="board">
      ${columns
        .map(
          (column) => `
      <section class="column" data-status="${column.key}">
        <div class="column-head">
          <div class="column-title"><span class="column-dot"></span>${column.title}</div>
          <span class="column-count">${counts[column.key]}</span>
        </div>
        <div class="column-hint">${column.hint}</div>
        <div class="column-cards">
          ${cardsHtml(cardsByStatus[column.key])}
        </div>
      </section>`
        )
        .join('\n')}
    </section>

    <footer class="board-foot">
      <div class="legend">
        <span><i style="background:#b42318"></i>P0 不做就不成立</span>
        <span><i style="background:#a85a0a"></i>P1 重要但可延后</span>
        <span><i style="background:#6d7a7b"></i>P2 锦上添花</span>
      </div>
      <span>数据源：docs/issues.json · 本地看板 HTML（docs/issue-board.html）</span>
    </footer>
  </main>
</body>
</html>
`;

fs.writeFileSync(path.join(docsDir, 'issue-board.html'), html, 'utf8');

const statusOrder = { Backlog: 0, 'To Do': 1, 'In Progress': 2, Done: 3 };
const sorted = [...data.issues].sort((a, b) => {
  const p = (x) => Number(String(x.priority).replace('P', ''));
  return p(a) - p(b) || statusOrder[a.status] - statusOrder[b.status] || a.id.localeCompare(b.id);
});

const mdRows = sorted
  .map(
    (issue) =>
      `| ${issue.id} | ${issue.title} | ${issue.priority} | ${issue.status} | ${issue.milestone} | ${(issue.labels || []).join(', ')} |`
  )
  .join('\n');

const markdown = `# Issue 看板总览

> 项目：${data.project}  
> 里程碑：${data.milestone}　负责人：${data.assignee}　生成日期：${data.generatedAt}

看板由 \`docs/issues.json\` 生成，网页版见 [issue-board.html](issue-board.html)，每张任务卡的完整说明见 \`docs/issues/\`。

## 状态统计

| Backlog | To Do | In Progress | Done | 合计 |
|---|---|---|---|---|
| ${counts.Backlog} | ${counts['To Do']} | ${counts['In Progress']} | ${counts.Done} | ${total} |

## 全部任务卡

| 编号 | 标题 | 优先级 | 状态 | 里程碑 | 标签 |
|---|---|---|---|---|---|
${mdRows}

## 说明

- 状态列含义：Backlog = 以后再说（P2）；To Do = 已排期未开始；In Progress = 正在做；Done = 已完成并验证。
- P0 用户故事全部拆成了独立任务卡，并在每个迭代结束时更新状态。
- 当前真实用户试用为 1/3（本人已完成，同学 B/C 待补录），对应 ISSUE-13。
`;

fs.writeFileSync(path.join(docsDir, 'ISSUE_BOARD.md'), markdown, 'utf8');

const issuesDir = path.join(docsDir, 'issues');
fs.mkdirSync(issuesDir, { recursive: true });
for (const issue of data.issues) {
  const lines = [
    `# ${issue.id} · ${issue.title}`,
    '',
    `- 优先级：${issue.priority}`,
    `- 状态：${issue.status}`,
    `- 里程碑：${issue.milestone}`,
    `- 负责人：${data.assignee}`,
    `- 标签：${(issue.labels || []).join(' / ')}`,
    '',
    '## 任务说明',
    '',
    issue.summary || '',
    '',
    '## 验收标准',
    '',
    ...(issue.acceptance?.length ? issue.acceptance.map((a) => `- [ ] ${a}`) : ['- 暂无']),
    '',
  ];
  fs.writeFileSync(path.join(issuesDir, `${issue.id}.md`), lines.join('\n'), 'utf8');
}

console.log(`issue board generated: ${total} issues, Done ${doneCount}, In Progress ${counts['In Progress']}, To Do ${counts['To Do']}, Backlog ${counts.Backlog}`);
