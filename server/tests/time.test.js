import { describe, expect, it } from 'vitest';
import { dayRange, zonedDateTime } from '../src/time.js';

describe('时区与自然日边界', () => {
  it('Asia/Shanghai 的自然日边界与 7 天窗口正确（UTC+8）', () => {
    const now = new Date('2026-12-23T11:00:00.000Z'); // 上海时间 19:00
    const range = dayRange(now, 'Asia/Shanghai');
    expect(range.start.toISOString()).toBe('2026-12-22T16:00:00.000Z');
    expect(range.end.toISOString()).toBe('2026-12-23T16:00:00.000Z');
    expect(range.weekEnd.toISOString()).toBe('2026-12-29T16:00:00.000Z');
  });

  it('UTC 时区的自然日边界正确', () => {
    const now = new Date('2026-12-23T11:00:00.000Z');
    const range = dayRange(now, 'UTC');
    expect(range.start.toISOString()).toBe('2026-12-23T00:00:00.000Z');
    expect(range.end.toISOString()).toBe('2026-12-24T00:00:00.000Z');
  });

  it('zonedDateTime 能把“今天 23:59（上海）”转换成正确的 UTC 时间', () => {
    const now = new Date('2026-12-23T11:00:00.000Z');
    expect(zonedDateTime(now, 'Asia/Shanghai', 0, 23, 59).toISOString()).toBe(
      '2026-12-23T15:59:00.000Z'
    );
    expect(zonedDateTime(now, 'Asia/Shanghai', 1, 23, 59).toISOString()).toBe(
      '2026-12-24T15:59:00.000Z'
    );
    expect(zonedDateTime(now, 'UTC', 0, 0, 0).toISOString()).toBe('2026-12-23T00:00:00.000Z');
  });
});
