// What each widget shows, worked out from the planner and the budget. Widgets can't ask DayBook anything:
// they only draw what's handed to them here, so everything is ready-made text, and what changes with time
// (today's date, what's next, dollars a day) comes as a list of moments.
import type { Expense } from '../../budget/shared/types';
import { type BudgetSummary, moneyFacts } from '../budget/summary';
import { nextUp, nextUpMoments } from '../domain/next';
import { buildPriorities } from '../domain/tasks';
import type { AppState, CategoryColor, ISODate } from '../domain/types';
import { dayCards } from '../domain/week';
import { planCells } from '../home/cells';
import type { AddItem, AddKind } from '../home/parse';
import { addDays, fromISODate, toISODate } from '../lib/dates';
import { weekdayShort } from '../lib/format';

export interface Entry<P> {
  date: Date;
  props: P;
}

/** An expense the owner logs often, one tap away in the Add anything widget. */
export interface Usual {
  id: string;
  /** "Coffee $5". */
  label: string;
  title: string;
  amount: number;
  /** 0 for none: the phone's widget storage can't hold an empty value. */
  category: number;
}
/** A tap on one of those, waiting for DayBook to put it in the budget. */
export interface UsualTap extends Usual {
  key: string;
  /** When it was tapped, in milliseconds: the expense goes on that day. */
  at: number;
}
export interface AddProps {
  items: { kind: AddKind; title: string; detail: string; ok: boolean }[];
  /** How many of the draft's items can be saved, and how many there are. */
  ready: number;
  total: number;
  /** When Save all was tapped, in milliseconds; 0 if it wasn't. */
  saveAt: number;
  usuals: Usual[];
  taps: UsualTap[];
}

const MOST_USUALS = 4;
const MOST_ITEMS = 5;

/** What was logged at least twice in the last 90 days, most often first, at its usual price. */
export function usualExpenses(expenses: Expense[], today: ISODate): Usual[] {
  const from = addDays(today, -90);
  const groups = new Map<string, Expense[]>();
  for (const e of expenses) {
    if (e.date < from || e.recurring_id != null || e.fund_id != null || !e.description.trim() || e.amount <= 0) continue;
    const key = e.description.trim().toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.entries()]
    .filter(([, list]) => list.length > 1)
    .sort((a, b) => b[1].length - a[1].length || b[1][0].date.localeCompare(a[1][0].date))
    .slice(0, MOST_USUALS)
    .map(([id, list]) => {
      const counts = new Map<number, number>();
      for (const e of list) counts.set(e.amount, (counts.get(e.amount) ?? 0) + 1);
      // The price paid most often; the newest one when they're all different (the list is newest first).
      const amount = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
      const title = list[0].description.trim();
      const price = Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
      return { id, label: `${title} ${price}`, title, amount, category: list[0].category_id ?? 0 };
    });
}

export function addProps(items: AddItem[], usuals: Usual[]): AddProps {
  return {
    items: items.slice(0, MOST_ITEMS).map((i) => ({ kind: i.kind, title: i.title, detail: i.detail, ok: !i.problem })),
    ready: items.filter((i) => !i.problem).length,
    total: items.length,
    saveAt: 0,
    usuals,
    taps: [],
  };
}

export interface NextDaysProps {
  days: { date: ISODate; name: string; day: number; items: { title: string; time: string; color: CategoryColor }[] }[];
  count: number;
}

const midnight = (d: ISODate) => fromISODate(d);

/** Seven days from today, plans and birthdays only: the routine comes round every week anyway. One entry a day, for a week. */
export function nextDays(s: AppState, now: Date): Entry<NextDaysProps>[] {
  const today = toISODate(now);
  return Array.from({ length: 7 }, (_, shift) => {
    const first = addDays(today, shift);
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(first, i);
      const items = dayCards(s, date, first)
        .filter((c) => c.source !== 'routine')
        .map((c) => ({ title: c.title, time: c.time, color: c.color }));
      return { date, name: i === 0 ? 'Today' : weekdayShort(date), day: Number(date.slice(8)), items };
    });
    return { date: shift === 0 ? now : midnight(first), props: { days, count: days.reduce((n, d) => n + d.items.length, 0) } };
  });
}

export interface PlanProps {
  cells: { day: number; look: 'today' | 'plan' | 'birthday' | 'none' }[];
}

export function planIcon(s: AppState, now: Date): Entry<PlanProps>[] {
  const today = toISODate(now);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i);
    return {
      date: i === 0 ? now : midnight(date),
      props: { cells: planCells(s, date).map((c) => ({ day: c.day, look: c.isToday ? ('today' as const) : (c.has ?? ('none' as const)) })) },
    };
  });
}

export interface MoneyProps {
  ready: boolean;
  /** 0–1. */
  left: number;
  big: string;
  under: string;
  extra: string;
  needs: string;
}

/** The same amount means more a day as the month runs out, and a new month starts over. */
export function money(b: BudgetSummary, now: Date): Entry<MoneyProps>[] {
  const today = toISODate(now);
  const show = (summary: BudgetSummary): MoneyProps => {
    const f = moneyFacts(summary);
    return { ready: summary.ready, left: summary.left, big: f.big, under: f.under, extra: f.extra ?? '', needs: summary.ready ? (summary.needs ?? '') : '' };
  };
  const out: Entry<MoneyProps>[] = [{ date: now, props: show(b) }];
  if (!b.ready) return out;
  for (let i = 1; i <= 7; i++) {
    const date = addDays(today, i);
    if (date.slice(0, 7) !== today.slice(0, 7)) {
      out.push({ date: midnight(date), props: { ready: false, left: 0, big: 'New month', under: 'open to start it', extra: '', needs: '' } });
      break;
    }
    const daysLeft = b.daysLeft - i;
    out.push({ date: midnight(date), props: show({ ...b, daysLeft, perDay: daysLeft > 0 ? Math.max(0, b.amount) / daysLeft : 0 }) });
  }
  return out;
}

export interface NextUpProps {
  headline: string;
  line: string;
}

/** iOS keeps a limited number of entries; two days of changes fit well within it. */
const MOST_MOMENTS = 30;

export function nextUpEntries(s: AppState, now: Date): Entry<NextUpProps>[] {
  const out: Entry<NextUpProps>[] = [];
  for (const date of nextUpMoments(s, now)) {
    const n = nextUp(s, date);
    const last = out[out.length - 1];
    if (last?.props.headline === n.headline && last.props.line === n.still) continue;
    out.push({ date, props: { headline: n.headline, line: n.still } });
  }
  return out.slice(0, MOST_MOMENTS);
}

export interface PrioritiesProps {
  tasks: { id: string; title: string; now: boolean; due: string }[];
  more: number;
  /** Ticked in the widget, waiting for DayBook. */
  done: string[];
}

const MOST_TASKS = 7;

/** Now, then Soon, in the same order as the Priorities tab. Due dates are spelled out: "today" would be wrong tomorrow. */
export function priorities(s: AppState, now: Date): PrioritiesProps {
  const rows = buildPriorities(s, toISODate(now), 'all')
    .sections.filter((x) => x.id !== 'someday')
    .flatMap((x) => x.rows.map((r) => ({ id: r.id, title: r.title, now: x.id === 'now', due: r.overdue ? 'Overdue' : (r.due ?? '') })));
  return { tasks: rows.slice(0, MOST_TASKS), more: Math.max(0, rows.length - MOST_TASKS), done: [] };
}
