import { type ReactNode, createContext, useContext, useSyncExternalStore } from 'react';

import type { OpenBudget } from './openBudget';

/** The open budget, or why it couldn't be opened. The planner works either way. */
export type BudgetState = { ok: true; budget: OpenBudget } | { ok: false; error: string };

const BudgetContext = createContext<BudgetState | null>(null);

export function BudgetProvider({ state, children }: { state: BudgetState; children: ReactNode }) {
  return <BudgetContext.Provider value={state}>{children}</BudgetContext.Provider>;
}

export function useBudget(): BudgetState {
  const state = useContext(BudgetContext);
  if (!state) throw new Error('useBudget needs a BudgetProvider');
  return state;
}

const never = () => () => {};

/** Changes whenever the budget's numbers do. Use it as a useMemo key. */
export function useBudgetVersion(): number {
  const state = useBudget();
  return useSyncExternalStore(state.ok ? state.budget.subscribe : never, () => (state.ok ? state.budget.version() : -1));
}
