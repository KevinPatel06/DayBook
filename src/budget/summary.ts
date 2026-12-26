// What the rest of DayBook shows of the budget: its gauge, what's left, and a word when it needs the owner.
import * as repo from '../../budget/core/repo';
import type { BudgetMonthView } from '../../budget/shared/types';

export interface BudgetSummary {
  /** False until the budget has been set up: there are no numbers yet. */
  ready: boolean;
  /** How much of the spending plan is left, 0–1: the same share the budget's gauge lights up. */
  left: number;
  /** Money left to spend this month; below zero when over. */
  amount: number;
  perDay: number;
  daysLeft: number;
  needs: string | null;
}

export const NO_BUDGET: BudgetSummary = { ready: false, left: 0, amount: 0, perDay: 0, daysLeft: 0, needs: null };

const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function budgetSummary(): BudgetSummary {
  return repo.getSettings().onboarded ? summaryOf(repo.budgetMonth()) : { ...NO_BUDGET, needs: 'Set up' };
}

export function summaryOf(v: BudgetMonthView): BudgetSummary {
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
  return { ready: true, left, amount: v.leftToSpend, perDay: Math.max(0, v.safePerDay), daysLeft: v.daysLeft, needs };
}

/** "$437", "$1,204": whole dollars, for reading at a glance. */
export function dollars(n: number): string {
  return `$${Math.round(Math.abs(n)).toLocaleString('en-US')}`;
}

export interface MoneyFacts {
  big: string;
  /** "left to spend", or "over this month". */
  under: string;
  extra: string | null;
  short: string;
}

export function moneyFacts(b: BudgetSummary): MoneyFacts {
  if (!b.ready) return { big: 'Set up', under: 'your budget', extra: null, short: 'Set up' };
  const over = Math.round(b.amount) < 0;
  return {
    big: dollars(b.amount),
    under: over ? 'over this month' : 'left to spend',
    extra: over ? null : `${dollars(Math.floor(b.perDay))} a day`,
    short: `${dollars(b.amount)} ${over ? 'over' : 'left'}`,
  };
}
