export const MINUTE_MS = 60 * 1000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

const pad2 = (n) => String(n).padStart(2, '0');

/** 任务是否处于逾期状态：只有未完成且已过截止时间才算逾期。 */
export function isOverdue(task, now = new Date()) {
  if (!task || task.status === 'DONE') return false;
  return new Date(task.due_at).getTime() < now.getTime();
}

/**
 * 倒计时文案（面向用户的简洁表达）：
 * 已逾期 -> "已逾期 N 天/小时/分钟"；未逾期 -> "还有 N 天" / "还剩 N 小时" / "还剩 N 分钟"。
 * 已完成的任务返回 null，由页面显示"已完成"。
 */
export function countdownLabel(task, now = new Date()) {
  if (!task || task.status === 'DONE') return null;
  const due = new Date(task.due_at).getTime();
  if (Number.isNaN(due)) return null;
  const diff = due - now.getTime();

  if (diff <= 0) {
    const overdue = -diff;
    if (overdue >= DAY_MS) return `已逾期 ${Math.floor(overdue / DAY_MS)} 天`;
    if (overdue >= HOUR_MS) return `已逾期 ${Math.floor(overdue / HOUR_MS)} 小时`;
    if (overdue >= MINUTE_MS) return `已逾期 ${Math.max(1, Math.floor(overdue / MINUTE_MS))} 分钟`;
    return '刚刚逾期';
  }

  if (diff < HOUR_MS) return `还剩 ${Math.max(1, Math.ceil(diff / MINUTE_MS))} 分钟`;
  if (diff < DAY_MS) return `还剩 ${Math.ceil(diff / HOUR_MS)} 小时`;
  return `还有 ${Math.max(1, Math.floor(diff / DAY_MS))} 天`;
}

/** 截止时间展示：12月25日 23:59（跨年时带年份）。 */
export function formatDue(iso, now = new Date()) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '时间待定';
  const year = d.getFullYear() === now.getFullYear() ? '' : `${d.getFullYear()}年`;
  return `${year}${d.getMonth() + 1}月${d.getDate()}日 ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function greeting(now = new Date()) {
  const h = now.getHours();
  if (h >= 5 && h < 11) return '早上好';
  if (h >= 11 && h < 13) return '中午好';
  if (h >= 13 && h < 18) return '下午好';
  if (h >= 18) return '晚上好';
  return '夜深了';
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function formatHeaderDate(now = new Date()) {
  return `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 · ${WEEKDAYS[now.getDay()]}`;
}

/** 把 ISO 时间转成 <input type="datetime-local"> 需要的本地时间字符串。 */
export function toLocalInputValue(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** datetime-local 的本地时间 -> UTC ISO；空值或非法值返回空字符串。 */
export function fromLocalInputValue(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString();
}

export function defaultDueInput(now = new Date()) {
  const d = new Date(now.getTime());
  d.setDate(d.getDate() + 1);
  d.setHours(23, 59, 0, 0);
  return toLocalInputValue(d.toISOString());
}

/** 把服务器数据做一次防御性整理，避免页面因脏数据崩溃。 */
export function safeTask(task) {
  return {
    ...task,
    title: task?.title || '未命名任务',
    note: task?.note || '',
    status: task?.status === 'DONE' ? 'DONE' : 'TODO',
  };
}
