import { describe, expect, it } from 'vitest';
import {
  DAY_MS,
  HOUR_MS,
  countdownLabel,
  defaultDueInput,
  formatDue,
  fromLocalInputValue,
  greeting,
  isOverdue,
  toLocalInputValue,
} from './time.js';

const NOW = new Date('2026-12-23T11:00:00.000Z');

const task = (overrides = {}) => ({
  id: 1,
  title: '测试任务',
  status: 'TODO',
  due_at: NOW.toISOString(),
  ...overrides,
});

describe('倒计时文案', () => {
  it('截止在 3 天后显示“还有 3 天”', () => {
    const t = task({ due_at: new Date(NOW.getTime() + 3 * DAY_MS).toISOString() });
    expect(countdownLabel(t, NOW)).toBe('还有 3 天');
  });

  it('超过一天但不足两天显示“还有 1 天”，不四舍五入成 2 天', () => {
    const t = task({
      due_at: new Date(NOW.getTime() + DAY_MS + 2 * HOUR_MS).toISOString(),
    });
    expect(countdownLabel(t, NOW)).toBe('还有 1 天');
  });

  it('逾期 2 天显示“已逾期 2 天”', () => {
    const t = task({ due_at: new Date(NOW.getTime() - 2 * DAY_MS).toISOString() });
    expect(countdownLabel(t, NOW)).toBe('已逾期 2 天');
  });

  it('逾期数小时 / 数分钟显示对应单位', () => {
    expect(
      countdownLabel(task({ due_at: new Date(NOW.getTime() - 3 * HOUR_MS).toISOString() }), NOW)
    ).toBe('已逾期 3 小时');
    expect(
      countdownLabel(task({ due_at: new Date(NOW.getTime() - 5 * 60 * 1000).toISOString() }), NOW)
    ).toBe('已逾期 5 分钟');
  });

  it('未逾期不足一天按小时 / 分钟显示', () => {
    expect(
      countdownLabel(task({ due_at: new Date(NOW.getTime() + 5 * HOUR_MS).toISOString() }), NOW)
    ).toBe('还剩 5 小时');
    expect(
      countdownLabel(task({ due_at: new Date(NOW.getTime() + 30 * 60 * 1000).toISOString() }), NOW)
    ).toBe('还剩 30 分钟');
  });

  it('刚好到截止时间算“刚刚逾期”', () => {
    expect(countdownLabel(task({ due_at: NOW.toISOString() }), NOW)).toBe('刚刚逾期');
  });

  it('已完成的任务返回 null，completed_at 不影响倒计时', () => {
    expect(countdownLabel(task({ status: 'DONE' }), NOW)).toBeNull();
  });
});

describe('逾期判定', () => {
  it('未完成且已过截止时间为逾期，完成或未到时间不算', () => {
    const past = new Date(NOW.getTime() - 1000).toISOString();
    const future = new Date(NOW.getTime() + 1000).toISOString();
    expect(isOverdue(task({ due_at: past }), NOW)).toBe(true);
    expect(isOverdue(task({ due_at: past, status: 'DONE' }), NOW)).toBe(false);
    expect(isOverdue(task({ due_at: future }), NOW)).toBe(false);
  });
});

describe('时间格式化与输入转换', () => {
  it('同年显示“月日 时:分”，跨年带上年份', () => {
    const due = new Date(2026, 11, 25, 23, 59, 0, 0);
    expect(formatDue(due.toISOString(), NOW)).toBe('12月25日 23:59');

    const nextYear = new Date(2027, 0, 2, 9, 5, 0, 0);
    expect(formatDue(nextYear.toISOString(), NOW)).toBe('2027年1月2日 09:05');
  });

  it('非法时间有兜底文案', () => {
    expect(formatDue('not-a-date', NOW)).toBe('时间待定');
  });

  it('datetime-local 值与 ISO 可以互相转换', () => {
    const local = new Date(2026, 11, 25, 23, 59, 0, 0);
    const iso = local.toISOString();
    expect(toLocalInputValue(iso)).toBe('2026-12-25T23:59');
    expect(fromLocalInputValue('2026-12-25T23:59')).toBe(iso);
    expect(fromLocalInputValue('')).toBe('');
    expect(fromLocalInputValue('不是时间')).toBe('');
  });

  it('默认截止时间设置为明天 23:59', () => {
    const expected = new Date(NOW.getTime());
    expected.setDate(expected.getDate() + 1);
    expected.setHours(23, 59, 0, 0);
    expect(defaultDueInput(NOW)).toBe(toLocalInputValue(expected.toISOString()));
  });
});

describe('问候语', () => {
  it('按本地小时返回对应问候语', () => {
    expect(greeting(new Date(2026, 11, 23, 8, 0))).toBe('早上好');
    expect(greeting(new Date(2026, 11, 23, 12, 0))).toBe('中午好');
    expect(greeting(new Date(2026, 11, 23, 15, 0))).toBe('下午好');
    expect(greeting(new Date(2026, 11, 23, 20, 0))).toBe('晚上好');
    expect(greeting(new Date(2026, 11, 23, 2, 0))).toBe('夜深了');
  });
});
