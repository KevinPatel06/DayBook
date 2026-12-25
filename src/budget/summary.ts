// What Home's Money tile shows: the budget's own gauge, and a word when it needs the owner.
import * as repo from '../../budget/core/repo';

export interface BudgetSummary {
  /** How much of the spending plan is left, 0–1: the same share the budget's gauge lights up. */
  left: number;
  needs: string | null;
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function budgetSummary(): BudgetSummary {
  if (!repo.getSettings().onboarded) return { left: 0, needs: 'Set up' };
  const v = repo.budgetMonth();
  const left = v.planned.spend > 0 ? clamp(v.leftToSpend / v.planned.spend) : 0;
  const needs = v.pendingPaydays.length
    ? 'Payday'
    : v.status === 'draft'
      ? 'New month'
      : repo.monthLeftover()
        ? 'Left over'
        : v.saving.due.length
          ? 'Deposit due'
          : null;
  return { left, needs };
}
