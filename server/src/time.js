const DAY_MS = 24 * 60 * 60 * 1000;
const formatters = new Map();

function formatter(timeZone) {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

export function zonedParts(date, timeZone) {
  const parts = formatter(timeZone).formatToParts(date);
  const out = {};
  for (const p of parts) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return {
    year: out.year,
    month: out.month,
    day: out.day,
    hour: out.hour,
    minute: out.minute,
    second: out.second,
  };
}

/** 某一时刻在指定时区的 UTC 偏移（分钟）。 */
export function tzOffsetMinutes(date, timeZone) {
  const p = zonedParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - (date.getTime() - date.getMilliseconds())) / 60000);
}

/** 指定时区里 "dayOffset 天 的 hour:minute" 对应的 UTC 时间。 */
export function zonedDateTime(now, timeZone, dayOffset, hour = 0, minute = 0) {
  const shifted = new Date(now.getTime() + dayOffset * DAY_MS);
  const p = zonedParts(shifted, timeZone);
  const naive = Date.UTC(p.year, p.month - 1, p.day, hour, minute, 0);
  let offset = tzOffsetMinutes(new Date(naive), timeZone);
  let utc = new Date(naive - offset * 60000);
  offset = tzOffsetMinutes(utc, timeZone);
  utc = new Date(naive - offset * 60000);
  return utc;
}

/** 当前时刻（可被测试注入 config.now）。 */
export function nowDate(config) {
  return typeof config?.now === 'function' ? config.now() : new Date();
}

export function nowIso(config, date) {
  return (date || nowDate(config)).toISOString();
}

/** 返回 now 所在自然日的 [start, end)，以及从该日零点起 7 天的边界。 */
export function dayRange(now, timeZone) {
  const p = zonedParts(now, timeZone);
  const naive = Date.UTC(p.year, p.month - 1, p.day);
  let offset = tzOffsetMinutes(new Date(naive), timeZone);
  let start = new Date(naive - offset * 60000);
  offset = tzOffsetMinutes(start, timeZone);
  start = new Date(naive - offset * 60000);
  return {
    start,
    end: new Date(start.getTime() + DAY_MS),
    weekEnd: new Date(start.getTime() + 7 * DAY_MS),
  };
}

export { DAY_MS };
