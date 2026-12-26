import { logTriggers } from './logReminder';

const base = { notify_enabled: true, notify_daily_log: true, notify_daily_time: '19:00', notify_log_every: 'daily' as const, notify_log_weekday: 6, notify_log_skip: true };
const wed = (h: number) => new Date(2026, 10, 4, h, 0);
const sun = (h: number) => new Date(2026, 10, 8, h, 0);

test('daily or weekly, at the chosen time', () => {
  expect(logTriggers(base, false, wed(12))).toEqual([{ kind: 'daily', hour: 19, minute: 0 }]);
  expect(logTriggers({ ...base, notify_log_every: 'weekly', notify_daily_time: '10:30' }, false, wed(12))).toEqual([{ kind: 'weekly', weekday: 6, hour: 10, minute: 30 }]);
});

test('off means nothing', () => {
  expect(logTriggers({ ...base, notify_daily_log: false }, false, wed(12))).toEqual([]);
  expect(logTriggers({ ...base, notify_enabled: false }, false, wed(12))).toEqual([]);
});

test("a day with an expense is skipped, and tomorrow's still comes", () => {
  const t = logTriggers(base, true, wed(12));
  expect(t).toHaveLength(14);
  expect(t[0]).toEqual({ kind: 'once', at: new Date(2026, 10, 5, 19, 0) });
  expect(logTriggers({ ...base, notify_log_skip: false }, true, wed(12))).toHaveLength(1);
  // Tonight's has already gone out: nothing to skip.
  expect(logTriggers(base, true, wed(20))).toEqual([{ kind: 'daily', hour: 19, minute: 0 }]);
});

test('weekly skips only on its own day', () => {
  const weekly = { ...base, notify_log_every: 'weekly' as const };
  expect(logTriggers(weekly, true, wed(12))).toEqual([{ kind: 'weekly', weekday: 6, hour: 19, minute: 0 }]);
  expect(logTriggers(weekly, true, sun(12))[0]).toEqual({ kind: 'once', at: new Date(2026, 10, 15, 19, 0) });
});
