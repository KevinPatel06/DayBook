// Ticking items on Today and Week (spec §3.2: today and earlier this week; future days read-only).
import { toISODate, weekStartOf } from '../lib/dates';
import { dayRecordFor } from './day';
import { goalCounts } from './lifecycle';
import type { AppState, GoalId, ISODate } from './types';

export function canTick(s: AppState, date: ISODate, today: ISODate): boolean {
  if (date > today || weekStartOf(date) !== weekStartOf(today)) return false;
  return !s.days[date]?.checkin;
}

/** Tick or untick one entry: a routine item id, `move:<id>`, or `task:<id>`. */
export function toggleEntry(s: AppState, date: ISODate, key: string, now: Date): AppState {
  if (!canTick(s, date, toISODate(now))) return s;
  if (key.startsWith('task:')) {
    const id = key.slice('task:'.length);
    const task = s.tasks[id];
    if (!task) return s;
    const { doneAt, ...rest } = task;
    return { ...s, tasks: { ...s.tasks, [id]: doneAt ? rest : { ...rest, doneAt: now.toISOString() } } };
  }
  const record = dayRecordFor(s, date);
  const ticks = { ...record.ticks };
  if (ticks[key]) delete ticks[key];
  else ticks[key] = now.toISOString();
  return { ...s, days: { ...s.days, [date]: { ...record, ticks } } };
}

/** When an entry was ticked; null while it isn't, or undefined when there's no such entry on that date. */
function tickedAt(s: AppState, date: ISODate, key: string): string | null | undefined {
  if (key.startsWith('task:')) {
    const task = s.tasks[key.slice('task:'.length)];
    return task && (task.doneAt ?? null);
  }
  const record = dayRecordFor(s, date);
  const known = key.startsWith('move:') ? !!s.moves[key.slice('move:'.length)] : record.items.some((i) => i.id === key);
  return known ? (record.ticks[key] ?? null) : undefined;
}

/** A finished week keeps its goal counts; bring them up to date after a late tick. */
function recount(s: AppState, week: ISODate): AppState {
  const saved = s.weeks[week];
  if (!saved) return s;
  const counts = goalCounts(s, week);
  const goals = { ...saved.goals };
  for (const id of Object.keys(goals) as GoalId[]) goals[id] = { ...goals[id], count: counts[id] };
  return { ...s, weeks: { ...s.weeks, [week]: { ...saved, goals } } };
}

/**
 * A tick made in a widget at an earlier moment, maybe on an earlier day. It counts as if it had been made in DayBook
 * right then. Nothing happens if the entry is already that way, is gone, or was ticked again since.
 */
export function setTickAt(s: AppState, date: ISODate, key: string, on: boolean, at: Date): AppState {
  const ticked = tickedAt(s, date, key);
  if (ticked === undefined || (ticked !== null) === on) return s;
  if (ticked !== null && new Date(ticked) > at) return s;
  const next = toggleEntry(s, date, key, at);
  return next === s ? s : recount(next, weekStartOf(date));
}
