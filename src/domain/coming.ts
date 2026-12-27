// What's still ahead: the owner's plans, birthdays and kept iPhone events. No routine: that comes round every week.
import { addDays, daysBetween, minutesOf } from '../lib/dates';
import { clockAmPm, shortDate, weekdayShort, whenLabel } from '../lib/format';
import { eventEnd, eventSpan, isBirthday, planEnd, planTimeLabel, spanLabel } from './day';
import type { AppState, BlockId, CategoryColor, ISODate, ImportedEvent, Minutes, Plan, When } from './types';
import { cardColor } from './week';

export interface Coming {
  /** The same from day to day, and readable: it's what the owner picks from in a widget's settings. */
  name: string;
  title: string;
  date: ISODate;
  /** The last day, for a plan that runs over several. */
  end: ISODate;
  /** When it starts, or -1 for all day. */
  minute: Minutes;
  color: CategoryColor;
  /** "7:30 PM", "Evening", "All day", "Day 2 of 3". */
  time: string;
}

/** Roughly when a part of the day begins, to put plans without a time in order. */
const BLOCK_START: Record<BlockId, Minutes> = { morning: 8 * 60, afternoon: 12 * 60, evening: 18 * 60, winddown: 21 * 60 };
const startOf = (w: When): Minutes => (w.kind === 'block' ? BLOCK_START[w.block] : w.kind === 'at' ? w.time : w.start);

interface Known extends Coming {
  plan?: Plan;
  event?: ImportedEvent;
}

/** Every plan and kept event from `today` on, soonest first. A year of events takes a moment, so ask once. */
export function everythingAhead(s: AppState, today: ISODate): Known[] {
  const plans = Object.values(s.plans);
  // Two dinners need telling apart, and still do once the first has passed.
  const times = new Map<string, number>();
  for (const p of plans) times.set(p.title, (times.get(p.title) ?? 0) + 1);
  const own = plans
    .filter((p) => planEnd(p) >= today)
    .map((p): Known => ({
      name: times.get(p.title) === 1 ? p.title : `${p.title}, ${shortDate(p.date)}`,
      title: p.title,
      date: p.date,
      end: planEnd(p),
      minute: startOf(p.when),
      color: cardColor(s, p.kind),
      time: planTimeLabel(p, p.date, whenLabel),
      plan: p,
    }));

  const off = new Set(s.calendar.offCalendars);
  const hidden = new Set(s.calendar.hidden);
  const events = s.calendar.events
    .filter((e) => !off.has(e.calendarId) && !hidden.has(e.key) && (e.date >= today || eventEnd(e) >= today))
    .map((e): Known => {
      const minute = e.allDay ? -1 : minutesOf(new Date(e.start));
      return {
        name: e.title,
        title: e.title,
        date: e.date,
        end: eventEnd(e),
        minute,
        color: cardColor(s, isBirthday(s, e) ? 'birthday' : 'event'),
        time: e.allDay ? 'All day' : clockAmPm(minute),
        event: e,
      };
    });
  return [...own, ...events].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.minute - b.minute));
}

/** The next ones as seen on `date`. An event that repeats is listed once, at its next date. */
export function comingFrom(all: Known[], date: ISODate, most = Infinity): Coming[] {
  const seen = new Set<string>();
  const out: Coming[] = [];
  for (const { plan, event, ...c } of all) {
    if (out.length >= most) break;
    if (c.end < date || seen.has(c.name)) continue;
    seen.add(c.name);
    const span = event && eventSpan(event, date);
    const later = plan && plan.date < date ? planTimeLabel(plan, date, whenLabel) : span ? spanLabel(span) : null;
    out.push(later ? { ...c, minute: -1, time: later } : c);
  }
  return out;
}

/** Days until it starts; 0 on the day itself and while it lasts. */
export const daysTo = (c: Coming, today: ISODate) => Math.max(0, daysBetween(today, c.date));

/** "Today, 7:30 PM", "Tomorrow", "Fri, 7:30 PM", "Fri, Jan 29th". */
export function comingWhen(c: Coming, today: ISODate): string {
  const days = daysTo(c, today);
  const time = c.minute < 0 && !c.time.startsWith('Day ') ? '' : `, ${c.time}`;
  if (days === 0) return `Today${time}`;
  if (days === 1) return `Tomorrow${time}`;
  return c.date < addDays(today, 7) ? `${weekdayShort(c.date)}${time}` : `${weekdayShort(c.date)}, ${shortDate(c.date)}`;
}
