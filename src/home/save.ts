// Puts sorted items where they belong: the planner's store or the budget.
import { IPC } from '../../budget/shared/ipc';
import type { Budget } from '../budget/budget';
import type { Store } from '../data/store';
import { addNote } from '../domain/notes';
import { savePlan } from '../domain/plans';
import { addTask, updateTask } from '../domain/tasks';
import type { AddItem } from './parse';

export interface Saved {
  saved: number;
  /** What couldn't be saved, to leave in the box. */
  left: string[];
  /** New plans, for the iPhone calendar. */
  planIds: string[];
}

export function saveItems(items: AddItem[], store: Store, budget: Budget | null, now: Date): Saved {
  const out: Saved = { saved: 0, left: [], planIds: [] };
  for (const item of items) {
    if (item.problem) {
      out.left.push(item.raw);
      continue;
    }
    try {
      if (item.kind === 'expense') {
        if (!budget) throw new Error('The budget is not open');
        budget.call(IPC.CREATE_EXPENSE, [item.expense]);
      } else if (item.kind === 'plan') {
        let id = '';
        store.update((s) => {
          const made = savePlan(s, item.plan, now);
          id = made.id;
          return made.state;
        });
        out.planIds.push(id);
      } else if (item.kind === 'task') {
        store.update((s) => {
          const made = addTask(s, { title: item.title }, now);
          return item.due ? updateTask(made.state, made.id, { due: item.due }, now) : made.state;
        });
      } else {
        store.update((s) => addNote(s, item.title, now).state);
      }
      out.saved++;
    } catch (e) {
      console.warn('Could not save', e);
      out.left.push(item.raw);
    }
  }
  return out;
}
