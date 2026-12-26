// Everything the budget's widgets show comes from here, read once for all of them.
import * as repo from '../../budget/core/repo';
import type { BudgetMonthView, Expense, PayFrequency, RecurringExpense, SavingsGoal } from '../../budget/shared/types';

export interface MoneyData {
  month: BudgetMonthView;
  /** Newest first. */
  expenses: Expense[];
  bills: RecurringExpense[];
  funds: SavingsGoal[];
  /** A payday to count from, and how often it comes; null until it's been set. */
  pay: { from: string; every: PayFrequency } | null;
}

/** Null until the budget has been set up. */
export function moneyData(expenses: Expense[]): MoneyData | null {
  const s = repo.getSettings();
  if (!s.onboarded) return null;
  return {
    month: repo.budgetMonth(),
    expenses,
    bills: repo.listRecurringExpenses(),
    funds: repo.listGoals(),
    pay: s.next_paycheck_date ? { from: s.next_paycheck_date, every: s.pay_frequency } : null,
  };
}
