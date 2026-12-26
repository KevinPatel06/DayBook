// Which reminders about coming plans and birthdays to set, worked out from each category's days ahead.
import { addDays, daysBetween, fromISODate, minutesOf, toISODate } from '../lib/dates';
import { clockAmPm, shortDate, weekdayShort, whenLabel } from '../lib/format';
import { categoryOf, daysAhead } from './categories';
import { isBirthday, planEnd, visibleEvents } from './day';
import type { AppState, ISODate, Plan, PlanAlert } from './types';

export interface PlanReminder {
  /** Stable for the same plan and lead, so a changed plan replaces its old reminder. */
  id: string;
  at: Date;
  title: string;
  body: string;
  /** The screen a tap opens. */
  href: string;
}

/** iOS keeps at most 64 waiting notifications for an app; the budget needs some of them. */
export const MAX_PLAN_REMINDERS = 40;
const ALERT_DAYS: Record<PlanAlert, number> = { dayOf: 0, dayBefore: 1, twoDaysBefore: 2 };

const momentOn = (date: ISODate, minutes: number): Date => {
  const d = fromISODate(date);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(minutes / 60), minutes % 60);
};

const lead = (days: number) => (days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${daysAhead(days)}`);
const dayLabel = (date: ISODate) => `${weekdayShort(date)}, ${shortDate(date)}`;

/** The iPhone calendar already alerts at 9 AM that day, so a second one would only repeat it. */
const calendarCovers = (p: Plan, days: number) => p.addToCalendar && !!p.calendarEventId && !!p.alert && ALERT_DAYS[p.alert] === days;

/** Reminders still ahead of `now`, soonest first. */
export function planReminders(s: AppState, now: Date): PlanReminder[] {
  const { planReminders: on, planRemindAt, planCategories, birthdayRemind } = s.settings;
  if (!on) return [];
  const today = toISODate(now);
  const out: PlanReminder[] = [];

  for (const p of Object.values(s.plans)) {
    if (planEnd(p) < today) continue;
    const category = categoryOf(planCategories, p.kind);
    const start = p.when.kind === 'at' ? p.when.time : p.when.kind === 'range' ? p.when.start : null;
    for (const days of category.remind) {
      if (calendarCovers(p, days)) continue;
      // On the day itself, a reminder after the plan has started is no use.
      if (days === 0 && start !== null && start <= planRemindAt) continue;
      out.push({
        id: `plan:${p.id}:${days}`,
        at: momentOn(addDays(p.date, -days), planRemindAt),
        title: `${lead(days)}: ${p.title}`,
        body: `${dayLabel(p.date)} · ${whenLabel(p.when)}`,
        href: `/plan?id=${p.id}`,
      });
    }
  }

  if (birthdayRemind.length) {
    const furthest = addDays(today, birthdayRemind[0] + 1 + 366);
    const seen = new Set<string>();
    for (const e of s.calendar.events) {
      if (e.date < today || e.date > furthest || !isBirthday(s, e)) continue;
      // The same birthday can sit in two calendars.
      const key = `${e.date}:${e.title.trim().toLowerCase()}`;
      if (seen.has(key) || !visibleEvents(s, e.date).includes(e)) continue;
      seen.add(key);
      const time = e.allDay ? '' : ` · ${clockAmPm(minutesOf(new Date(e.start)))}`;
      for (const days of birthdayRemind) {
        out.push({
          id: `plan:birthday:${key}:${days}`,
          at: momentOn(addDays(e.date, -days), planRemindAt),
          title: `${lead(days)}: ${e.title}`,
          body: `${dayLabel(e.date)}${time}`,
          href: `/day/${e.date}`,
        });
      }
    }
  }

  return out
    .filter((r) => r.at.getTime() > now.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime() || a.id.localeCompare(b.id))
    .slice(0, MAX_PLAN_REMINDERS);
}

/** "Fri, Jan 1st · 2 reminders ahead": what the Notifications page says is waiting. */
export function nextReminderLine(reminders: PlanReminder[], now: Date): string | null {
  const first = reminders[0];
  if (!first) return null;
  const date = toISODate(first.at);
  const gap = daysBetween(toISODate(now), date);
  return `Next: ${gap === 0 ? 'today' : gap === 1 ? 'tomorrow' : dayLabel(date)}, ${clockAmPm(minutesOf(first.at))}`;
}
