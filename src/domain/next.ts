// The one thing coming up next, for Home's Plan tile and the Next up widget.
import { addDays, daysBetween, minutesOf, toISODate } from '../lib/dates';
import { clock, clockAmPm, weekdayName } from '../lib/format';
import { type AssembledBlock, type DayEntry, assembleDay, isTickable } from './day';
import type { AppState, ISODate, Minutes, When } from './types';

export interface NextUp {
  /** "Gym at 6:00", or just "Gym" when it has no set time. */
  headline: string;
  /** "Tonight, in 2 hours". */
  line: string;
  /** The same without counting down, for a widget: "Tonight, 6:00 PM". */
  still: string;
  date: ISODate | null;
  /** The moment it starts, when it has a set time. */
  starts?: Date;
}

interface Candidate {
  title: string;
  date: ISODate;
  start: Minutes;
  /** Has a clock time of its own; otherwise `start` is where its part of the day begins. */
  timed: boolean;
  /** When it's no longer coming up. */
  until: Minutes;
  own: boolean;
}

const HORIZON_DAYS = 7;

const startOf = (w: When): Minutes | null => (w.kind === 'at' ? w.time : w.kind === 'range' ? w.start : null);

function candidate(e: DayEntry, block: AssembledBlock['times'], date: ISODate): Candidate | null {
  if (isTickable(e) && e.done) return null;
  const at = (title: string, time: Minutes | null | undefined, own: boolean): Candidate => {
    const timed = time !== null && time !== undefined;
    return { title, date, start: timed ? time : block.start, timed, until: timed ? time : (block.end ?? 1440), own };
  };
  if (e.type === 'task') return at(e.task.title, null, false);
  if (e.type === 'routine') return at(e.item.title, e.item.time, false);
  if (e.type === 'moved') return at(e.item.title, null, false);
  if (e.type === 'event') return at(e.event.title, minutesOf(new Date(e.event.start)), true);
  return at(e.plan.title, startOf(e.plan.when), e.type === 'plan');
}

function candidatesOn(s: AppState, date: ISODate): Candidate[] {
  const day = assembleDay(s, date);
  const timed = day.blocks.flatMap((b) => b.entries.map((e) => candidate(e, b.times, date)));
  // All-day things (a birthday, day 2 of a trip) count for the whole day.
  const allDay = day.allDay.map((e): Candidate | null => {
    const title = e.type === 'event' ? e.event.title : e.type === 'plan' ? e.plan.title : null;
    return title === null ? null : { title, date, start: 0, timed: false, until: 1440, own: true };
  });
  return [...timed, ...allDay].filter((c): c is Candidate => c !== null);
}

/** Set times first, then the owner's plans, then the earliest. */
const order = (a: Candidate, b: Candidate) => Number(b.timed) - Number(a.timed) || a.start - b.start || Number(b.own) - Number(a.own);

function pick(s: AppState, now: Date): Candidate | null {
  const today = toISODate(now);
  const minute = minutesOf(now);
  const later = candidatesOn(s, today).filter((c) => c.until > minute);
  if (later.length) return later.sort(order)[0];
  const tomorrow = candidatesOn(s, addDays(today, 1));
  if (tomorrow.length) return tomorrow.sort(order)[0];
  // Further out only plans count: the routine comes round every week anyway.
  for (let i = 2; i <= HORIZON_DAYS; i++) {
    const own = candidatesOn(s, addDays(today, i)).filter((c) => c.own);
    if (own.length) return own.sort(order)[0];
  }
  return null;
}

const partOfDay = (m: Minutes) => (m < 12 * 60 ? 'This morning' : m < 17 * 60 ? 'This afternoon' : 'Tonight');

function countdown(minutes: number): string {
  if (minutes < 1) return 'now';
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return `in ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
}

export function nextUp(s: AppState, now: Date): NextUp {
  const c = pick(s, now);
  if (!c) return { headline: 'All clear', line: 'Nothing planned this week', still: 'Nothing planned this week', date: null };
  const today = toISODate(now);
  const gap = daysBetween(today, c.date);
  const [y, m, d] = c.date.split('-').map(Number);
  const starts = c.timed ? { starts: new Date(y, m - 1, d, 0, c.start) } : {};
  const headline = c.timed ? `${c.title} at ${clock(c.start)}` : c.title;
  const allDay = !c.timed && c.until === 1440 && c.start === 0;
  if (gap === 0) {
    const part = allDay ? 'Today' : partOfDay(Math.max(c.start, minutesOf(now)));
    return {
      headline,
      line: c.timed ? `${part}, ${countdown(c.start - minutesOf(now))}` : part,
      still: c.timed ? `${part}, ${clockAmPm(c.start)}` : part,
      date: c.date,
      ...starts,
    };
  }
  const day = gap === 1 ? 'Tomorrow' : weekdayName(c.date);
  return { headline, line: gap === 1 ? day : `${day}, in ${gap} days`, still: c.timed ? `${day}, ${clockAmPm(c.start)}` : day, date: c.date, ...starts };
}

/** Moments when what's next changes over the coming two days, so a widget keeps up with the app closed. */
export function nextUpMoments(s: AppState, now: Date): Date[] {
  const today = toISODate(now);
  const out = [now];
  for (let i = 0; i <= 2; i++) {
    const date = addDays(today, i);
    const [y, m, d] = date.split('-').map(Number);
    const at = (minute: Minutes) => new Date(y, m - 1, d, 0, minute);
    const minutes = new Set([0, 12 * 60, 17 * 60, ...candidatesOn(s, date).map((c) => c.until)]);
    for (const minute of minutes) out.push(at(Math.min(minute, 1440)));
  }
  return [...new Map(out.filter((t) => t >= now).map((t) => [t.getTime(), t])).values()].sort((a, b) => a.getTime() - b.getTime());
}
