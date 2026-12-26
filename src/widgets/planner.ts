// What the planner's widgets show. Like data.ts: ready-made text, and a list of moments for what changes with time.
import { type Coming, comingFrom, comingWhen, daysTo, everythingAhead } from '../domain/coming';
import { type TickEntry, assembleDay, isTickable } from '../domain/day';
import { goalCounts } from '../domain/lifecycle';
import { nextUp, nextUpMoments } from '../domain/next';
import { blockAt } from '../domain/template';
import type { AppState, BlockTimes, CategoryColor, GoalId, ISODate } from '../domain/types';
import { type WeekCard, dayCards } from '../domain/week';
import { addDays, daysBetween, fromISODate, minutesOf, toISODate, weekStartOf } from '../lib/dates';
import { BLOCK_NAME, clock, monthName, plural, shortDate, weekdayName, weekdayShort } from '../lib/format';
import type { Entry } from './data';

/** The planner's days, each put together once however many widgets and moments ask for it. */
export function dayCache(s: AppState, today: ISODate) {
  const days = new Map<ISODate, ReturnType<typeof assembleDay>>();
  const cards = new Map<ISODate, WeekCard[]>();
  let ahead: ReturnType<typeof everythingAhead> | null = null;
  const once = <T>(map: Map<ISODate, T>, date: ISODate, make: () => T): T => {
    const had = map.get(date);
    if (had) return had;
    const made = make();
    map.set(date, made);
    return made;
  };
  return {
    day: (date: ISODate) => once(days, date, () => assembleDay(s, date)),
    /** Plans, birthdays and kept events; no routine. */
    cards: (date: ISODate) => once(cards, date, () => dayCards(s, date, today).filter((c) => c.source !== 'routine')),
    /** What's coming, as seen on that date. */
    coming: (date: ISODate, most?: number) => comingFrom((ahead ??= everythingAhead(s, today)), date, most),
  };
}
export type DayCache = ReturnType<typeof dayCache>;

const at = (date: ISODate, minute: number) => {
  const d = fromISODate(date);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, minute);
};
const sorted = (now: Date, moments: Date[]) => [now, ...[...new Map(moments.filter((m) => m > now).map((m) => [m.getTime(), m])).values()].sort((a, b) => a.getTime() - b.getTime())];

// ——— Countdown ———

export interface CountdownProps {
  items: { name: string; title: string; days: number; when: string; date: ISODate; color: CategoryColor }[];
}
const COUNT_AHEAD = 14;
const MOST_COMING = 24;

const countdownItem = (c: Coming, today: ISODate): CountdownProps['items'][number] => {
  const days = daysTo(c, today);
  return { name: c.name, title: c.title, days, when: days === 0 ? comingWhen(c, today) : `${weekdayShort(c.date)}, ${shortDate(c.date)}`, date: days === 0 ? today : c.date, color: c.color };
};

/** Every plan it could be counting down to: which one it shows is chosen on the widget itself. */
export function countdown(s: AppState, now: Date, days = dayCache(s, toISODate(now))): Entry<CountdownProps>[] {
  const today = toISODate(now);
  return Array.from({ length: COUNT_AHEAD }, (_, i) => {
    const date = addDays(today, i);
    const items = days.coming(date, MOST_COMING).map((c) => countdownItem(c, date));
    return { date: i === 0 ? now : fromISODate(date), props: { items } };
  });
}

// ——— Ticking in a widget ———

/** A tick made in a widget, waiting for DayBook. */
export interface TickTap {
  key: string;
  /** The day it's for. */
  date: ISODate;
  on: boolean;
  /** When it was tapped, in milliseconds. */
  at: number;
}

const titleOf = (e: TickEntry) => (e.type === 'task' ? e.task.title : e.item.title);

// ——— Right now ———

export interface RightNowProps {
  date: ISODate;
  /** "Evening", or "Day's done". */
  part: string;
  /** "until 9:00", or "from 7:00" before the day begins. */
  until: string;
  /** Not done first. */
  items: { key: string; title: string; done: boolean }[];
  /** What to say when there's nothing to tick: "Work", or what tomorrow starts with. */
  note: string;
  taps: TickTap[];
}
const MOST_NOW = 8;

function rightNowAt(days: DayCache, moment: Date): RightNowProps {
  const date = toISODate(moment);
  const { blocks, record } = days.day(date);
  const times = blocks.map((b) => b.times);
  const spot = blockAt(times, minutesOf(moment));
  if (spot === 'after' || record.checkin || blocks.length === 0) {
    const tomorrow = days.day(addDays(date, 1));
    const first = tomorrow.blocks.flatMap((b) => b.entries.filter(isTickable)).map(titleOf)[0];
    return { date, part: "Day's done", until: '', items: [], note: first ? `Tomorrow: ${first}` : 'Nothing set for tomorrow', taps: [] };
  }
  const block = spot === 'before' ? blocks[0] : blocks.find((b) => b.times.id === spot)!;
  const items = block.entries.filter(isTickable).map((e) => ({ key: e.key, title: titleOf(e), done: e.done }));
  const { start, end, label } = block.times;
  return {
    date,
    part: BLOCK_NAME[block.times.id],
    until: spot === 'before' ? `from ${clock(start)}` : end === null ? '' : `until ${clock(end)}`,
    items: [...items.filter((i) => !i.done), ...items.filter((i) => i.done)].slice(0, MOST_NOW),
    note: label ?? 'Nothing to tick',
    taps: [],
  };
}

/** One moment for each part of today and tomorrow. */
export function rightNow(s: AppState, now: Date, days = dayCache(s, toISODate(now))): Entry<RightNowProps>[] {
  const today = toISODate(now);
  const moments = [0, 1].flatMap((i) => {
    const date = addDays(today, i);
    const times = days.day(date).blocks.map((b) => b.times);
    const last = times[times.length - 1]?.end;
    return [at(date, 0), ...times.map((b) => at(date, b.start)), ...(last ? [at(date, last)] : [])];
  });
  return sorted(now, moments).map((date) => ({ date, props: rightNowAt(days, date) }));
}

// ——— Week goals ———

export interface WeekGoalsProps {
  goals: {
    id: GoalId;
    name: string;
    count: number;
    target: number;
    /** What an empty box ticks: today's, or else the latest one missed this week. */
    open: { key: string; date: ISODate; day: string }[];
  }[];
  taps: (TickTap & { goal: GoalId })[];
}
const GOALS: { id: GoalId; name: string }[] = [
  { id: 'gym', name: 'Gym' },
  { id: 'cardio', name: 'Cardio' },
  { id: 'trading', name: 'Trading' },
];
const WEEK = 7;

function openFor(goal: GoalId, days: DayCache, date: ISODate): WeekGoalsProps['goals'][number]['open'] {
  const out: WeekGoalsProps['goals'][number]['open'] = [];
  for (let d = date; d >= weekStartOf(date); d = addDays(d, -1)) {
    const { record, blocks } = days.day(d);
    if (record.checkin) continue;
    for (const e of blocks.flatMap((b) => b.entries)) {
      if ((e.type === 'routine' || e.type === 'moved') && e.item.goal === goal && !e.done) out.push({ key: e.key, date: d, day: d === date ? 'today' : weekdayName(d) });
    }
  }
  return out;
}

/** A new look every midnight: Monday starts from nothing. Goals set to 0 are left out. */
export function weekGoals(s: AppState, now: Date, days = dayCache(s, toISODate(now))): Entry<WeekGoalsProps>[] {
  const today = toISODate(now);
  return Array.from({ length: WEEK }, (_, i) => {
    const date = addDays(today, i);
    const counts = goalCounts(s, weekStartOf(date));
    const goals = GOALS.filter((g) => s.goalTargets[g.id] > 0).map((g) => {
      const target = s.goalTargets[g.id];
      const count = counts[g.id];
      return { ...g, count, target, open: openFor(g.id, days, date).slice(0, Math.max(0, target - count)) };
    });
    return { date: i === 0 ? now : fromISODate(date), props: { goals, taps: [] } };
  });
}

// ——— Month ———

export interface MonthProps {
  month: string;
  /** "4 plans left". */
  left: string;
  /** Rows of seven, Monday first. */
  cells: {
    date: ISODate;
    day: number;
    look: 'out' | 'free' | CategoryColor;
    today: boolean;
    past: boolean;
    /** Runs on from the day before, or into the day after: a plan over several days. */
    from: boolean;
    into: boolean;
  }[];
  /** The next plan; an empty title when there's none. */
  next: { title: string; when: string; color: CategoryColor };
}

function monthAt(s: AppState, moment: Date, days: DayCache): MonthProps {
  const today = toISODate(moment);
  const month = today.slice(0, 7);
  const first = `${month}-01`;
  const long = (c?: WeekCard) => !!c?.planId && !!s.plans[c.planId]?.endDate && s.plans[c.planId].endDate! > s.plans[c.planId].date;
  /** The plan that gives a day its color: one over several days, then a birthday, then the first. */
  const lead = (date: ISODate) => {
    if (date.slice(0, 7) !== month) return undefined;
    const cards = days.cards(date);
    return cards.find(long) ?? cards.find((c) => c.kind === 'birthday') ?? cards[0];
  };
  const cells: MonthProps['cells'] = [];
  const ahead = new Set<string>();
  for (let w = weekStartOf(first); w < first || w.slice(0, 7) === month; w = addDays(w, 7)) {
    for (let i = 0; i < 7; i++) {
      const date = addDays(w, i);
      const inMonth = date.slice(0, 7) === month;
      const card = lead(date);
      // Today has its own shape, so a plan over several days stops on either side of it.
      const joins = (other: ISODate) => date !== today && other !== today && long(card) && lead(other)?.key === card!.key;
      if (inMonth && date >= today) for (const c of days.cards(date)) ahead.add(long(c) ? c.key : `${date}:${c.key}`);
      cells.push({
        date,
        day: Number(date.slice(8)),
        look: !inMonth ? 'out' : (card?.color ?? 'free'),
        today: date === today,
        past: date < today,
        from: i > 0 && joins(addDays(date, -1)),
        into: i < 6 && joins(addDays(date, 1)),
      });
    }
  }
  const minute = minutesOf(moment);
  const next = days.coming(today, MOST_COMING).find((c) => c.date > today || c.minute < 0 || c.minute > minute);
  return {
    month: monthName(today),
    left: ahead.size === 0 ? 'No plans left' : `${plural(ahead.size, 'plan')} left`,
    cells,
    next: next ? { title: next.title, when: comingWhen(next, today), color: next.color } : { title: '', when: '', color: 'blue' },
  };
}

/** Each midnight for a week, and whenever one of today's or tomorrow's plans has begun. */
export function monthView(s: AppState, now: Date, days = dayCache(s, toISODate(now))): Entry<MonthProps>[] {
  const today = toISODate(now);
  const begun = days
    .coming(today, MOST_COMING)
    .filter((c) => c.minute >= 0 && daysBetween(today, c.date) <= 1)
    .map((c) => at(c.date, c.minute));
  const midnights = Array.from({ length: WEEK - 1 }, (_, i) => fromISODate(addDays(today, i + 1)));
  return sorted(now, [...midnights, ...begun]).map((date) => ({ date, props: monthAt(s, date, days) }));
}

// ——— Next up ———

export interface NextUpProps {
  headline: string;
  /** "Tonight, 6:00 PM". */
  line: string;
  /** When it starts, in milliseconds, if that's within a few hours: the Lock Screen counts down to it. Otherwise 0. */
  at: number;
  /** For the line above the clock: "Gym at 6:00 · $437 left". */
  short: string;
  /** The day's parts to scale: how long each is, and how much of it has passed, 0–1. */
  parts: { length: number; past: number }[];
}

/** iOS keeps a limited number of moments. */
const MOST_MOMENTS = 40;
/** The line above the clock cuts off much more than this. */
const INLINE_LETTERS = 30;
const SOON_MS = 6 * 3_600_000;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const endOf = (b: BlockTimes) => b.end ?? 1440;

/** `left` is what the budget has to say ("$437 left"), or empty. */
export function nextUpEntries(s: AppState, now: Date, left = '', days = dayCache(s, toISODate(now))): Entry<NextUpProps>[] {
  // The day's strip moves on every hour, today and tomorrow; what's next changes when it changes.
  const hours = Array.from({ length: 48 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), i));
  const awake = hours.filter((h) => {
    const times = days.day(toISODate(h)).blocks.map((b) => b.times);
    return times.length > 0 && minutesOf(h) > times[0].start && minutesOf(h) <= endOf(times[times.length - 1]);
  });
  const out: Entry<NextUpProps>[] = [];
  let last = '';
  for (const date of sorted(now, [...nextUpMoments(s, now), ...awake])) {
    const n = nextUp(s, date);
    // All to the hour, so opening DayBook at ten past doesn't make it look different.
    const minute = Math.floor(minutesOf(date) / 60) * 60;
    const hour = at(toISODate(date), minute).getTime();
    const short = left && `${n.headline} · ${left}`.length <= INLINE_LETTERS ? `${n.headline} · ${left}` : n.headline;
    const starts = n.starts && n.starts.getTime() - hour <= SOON_MS ? n.starts.getTime() : 0;
    const parts = days.day(toISODate(date)).blocks.map(({ times: b }) => ({ length: endOf(b) - b.start, past: Math.round(clamp((minute - b.start) / (endOf(b) - b.start)) * 100) / 100 }));
    const props = { headline: n.headline, line: n.still, at: starts, short, parts };
    const look = JSON.stringify(props);
    if (look !== last) out.push({ date, props });
    last = look;
  }
  return out.slice(0, MOST_MOMENTS);
}
