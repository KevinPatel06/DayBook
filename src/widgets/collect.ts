// Puts what was tapped in the widgets where it belongs. A widget can't reach DayBook's data, so its taps
// wait with it until DayBook runs.
import { IPC } from '../../budget/shared/ipc';
import type { ExpenseCategory } from '../../budget/shared/types';
import type { Budget } from '../budget/budget';
import type { Store } from '../data/store';
import { toggleTaskDone } from '../domain/tasks';
import { setTickAt } from '../domain/ticks';
import { addContext, sortDraft } from '../home/context';
import { getDraft, keepLeft, setDraft } from '../home/draft';
import { saveItems } from '../home/save';
import { toISODate } from '../lib/dates';
import type { AddProps, UsualTap } from './data';
import type { TickTap } from './planner';

/** Save all, as if it had been tapped in DayBook at that moment: "coffee 5" goes on that day. Returns new plans' ids. */
export function collectSave(saveAt: number, store: Store, budget: Budget | null): string[] {
  const at = new Date(saveAt);
  const draft = getDraft();
  const context = addContext(budget, store.getState().settings.planCategories, toISODate(at));
  const done = saveItems(sortDraft(draft, context), store, budget, at);
  setDraft(keepLeft(draft, done.left));
  return done.planIds;
}

/** Expenses added with one tap. Returns the ones that couldn't be saved, to try again later. */
export function collectTaps(taps: UsualTap[], budget: Budget | null): UsualTap[] {
  if (taps.length === 0) return [];
  if (!budget) return taps;
  const known = new Set((budget.call(IPC.LIST_EXPENSE_CATEGORIES, []) as ExpenseCategory[]).map((c) => c.id));
  return taps.filter((t) => {
    try {
      budget.call(IPC.CREATE_EXPENSE, [
        { description: t.title, amount: t.amount, date: toISODate(new Date(t.at)), category_id: known.has(t.category) ? t.category : null },
      ]);
      return false;
    } catch (e) {
      console.warn('Could not save a widget tap', e);
      return true;
    }
  });
}

/** Tasks ticked in the widget. One finished or deleted in DayBook since then is left alone. */
export function collectDone(ids: string[], store: Store, now: Date): void {
  for (const id of ids) {
    const task = store.getState().tasks[id];
    if (task && !task.doneAt) store.update((s) => toggleTaskDone(s, id, now));
  }
}

/** Ticks from Right now and Week goals, in the order they were made, each on its own day. */
export function collectTicks(taps: TickTap[], store: Store): void {
  for (const t of [...taps].sort((a, b) => a.at - b.at)) store.update((s) => setTickAt(s, t.date, t.key, t.on, new Date(t.at)));
}

export const nothingTapped = (p?: AddProps) => !p || (p.saveAt === 0 && p.taps.length === 0);
