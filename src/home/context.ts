// What Add anything needs to know to sort a line: today, the budget's categories, and how past expenses were filed.
import { IPC } from '../../budget/shared/ipc';
import type { Expense, ExpenseCategory } from '../../budget/shared/types';
import type { Budget } from '../budget/budget';
import type { ISODate, PlanCategory } from '../domain/types';
import type { Draft } from './draft';
import { type AddContext, type AddItem, parseItem, splitText } from './parse';

interface Lists {
  budget: Budget;
  version: number;
  expenses: Expense[];
  categories: ExpenseCategory[];
}
let lists: Lists | null = null;

/** Every expense and category. Reading them takes a moment, so they're kept until the budget changes. */
export function budgetLists(budget: Budget): Lists {
  if (lists?.budget !== budget || lists.version !== budget.version()) {
    const expenses = budget.call(IPC.LIST_EXPENSES, []) as Expense[];
    const categories = budget.call(IPC.LIST_EXPENSE_CATEGORIES, []) as ExpenseCategory[];
    // The version is read last: listing can itself add recurring expenses that came due.
    lists = { budget, version: budget.version(), expenses, categories };
  }
  return lists;
}

export function addContext(budget: Budget | null, planCategories: PlanCategory[], today: ISODate): AddContext {
  const context: AddContext = { today, categories: [], history: [], budgetOpen: !!budget, planCategories };
  if (!budget) return context;
  try {
    const { expenses, categories } = budgetLists(budget);
    return { ...context, categories, history: expenses };
  } catch (e) {
    console.warn('Budget lists failed', e);
    return context;
  }
}

export const sortDraft = (d: Draft, context: AddContext): AddItem[] => splitText(d.text).map((raw) => parseItem(raw, context, d.picks[raw]));
