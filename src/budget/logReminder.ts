// When to ask for expenses: every day or once a week, and not on a day that already has one.
import type { AppSettings } from '../../budget/shared/types';
import { addDays, fromISODate, toISODate, weekdayOf } from '../lib/dates';

export type LogTrigger =
  | { kind: 'daily'; hour: number; minute: number }
  /** weekday: 0 = Monday … 6 = Sunday. */
  | { kind: 'weekly'; weekday: number; hour: number; minute: number }
  | { kind: 'once'; at: Date };

type LogSettings = Pick<AppSettings, 'notify_enabled' | 'notify_daily_log' | 'notify_daily_time' | 'notify_log_every' | 'notify_log_weekday' | 'notify_log_skip'>;

/** How many single reminders stand in for a repeating one while today's is skipped. */
const DAYS_AHEAD = 14;
const WEEKS_AHEAD = 6;

/**
 * A repeating reminder can't miss just one turn. So when today's isn't needed, single ones are set for the
 * coming days instead; the next time DayBook opens they become a repeating one again.
 */
export function logTriggers(s: LogSettings, loggedToday: boolean, now: Date): LogTrigger[] {
  if (!s.notify_enabled || !s.notify_daily_log) return [];
  const [hour, minute] = s.notify_daily_time.split(':').map(Number);
  const weekly = s.notify_log_every === 'weekly';
  const today = toISODate(now);
  const at = (date: string) => {
    const d = fromISODate(date);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute);
  };
  const dueToday = (!weekly || weekdayOf(today) === s.notify_log_weekday) && at(today) > now;
  if (dueToday && loggedToday && s.notify_log_skip) {
    const step = weekly ? 7 : 1;
    return Array.from({ length: weekly ? WEEKS_AHEAD : DAYS_AHEAD }, (_, i) => ({ kind: 'once', at: at(addDays(today, (i + 1) * step)) }));
  }
  return [weekly ? { kind: 'weekly', weekday: s.notify_log_weekday, hour, minute } : { kind: 'daily', hour, minute }];
}
