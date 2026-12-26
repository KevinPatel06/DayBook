// The apps on DayBook's home. To add one: build its screens under src/app/, then add an entry here.
import type { Href } from 'expo-router';
import { type ReactNode, useMemo } from 'react';

import { useBudget, useBudgetVersion } from '../budget/BudgetContext';
import { type BudgetSummary, NO_BUDGET, budgetSummary, moneyFacts } from '../budget/summary';
import { useAppState } from '../data/StoreContext';
import { nextUp } from '../domain/next';
import { toISODate } from '../lib/dates';
import { useNow } from '../ui/useNow';
import { planCells } from './cells';
import { MoneyPicture, PlanPicture } from './pictures';

/** What a tile says: the one thing worth knowing before opening the app. */
export interface AppFacts {
  /** The headline, in big type: "Gym at 6:00", "$437". */
  big: string;
  under: string;
  extra: string | null;
  /** The same on a small tile, once there are more than two apps. */
  short: string;
  /** A word or two when the app needs the owner ("Payday"), or null. */
  needs: string | null;
}

export interface HomeApp {
  id: string;
  name: string;
  href: Href;
  /** The tile's color, its text, and the softer text for `extra`. The same in the dark look. */
  look: { bg: string; ink: string; soft: string };
  /** How big `big` is on a wide tile when it's short. */
  bigSize: number;
  /** The cropped picture in the tile's corner, 200 × 150 at any width. */
  Picture: (props: { width: number }) => ReactNode;
  /** Always the same hook for an app, so it may use hooks. */
  useFacts: () => AppFacts;
}

function PlanTilePicture({ width }: { width: number }) {
  const s = useAppState();
  const today = toISODate(useNow());
  const cells = useMemo(() => planCells(s, today), [s, today]);
  return <PlanPicture cells={cells} width={width} />;
}

function usePlanFacts(): AppFacts {
  const s = useAppState();
  const now = useNow();
  return useMemo(() => {
    const next = nextUp(s, now);
    return { big: next.headline, under: next.line, extra: null, short: next.headline, needs: null };
  }, [s, now]);
}

export function useBudgetSummary(): BudgetSummary {
  const state = useBudget();
  const version = useBudgetVersion();
  const today = toISODate(useNow());
  return useMemo(() => {
    if (!state.ok) return NO_BUDGET;
    try {
      return budgetSummary();
    } catch (e) {
      console.warn('Budget summary failed', e);
      return NO_BUDGET;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- version and today say when the numbers may differ
  }, [state, version, today]);
}

function MoneyTilePicture({ width }: { width: number }) {
  return <MoneyPicture left={useBudgetSummary().left} width={width} />;
}

function useMoneyFacts(): AppFacts {
  const b = useBudgetSummary();
  return { ...moneyFacts(b), needs: b.ready ? b.needs : null };
}

export const APPS: HomeApp[] = [
  { id: 'plan', name: 'Plan', href: '/planner', look: { bg: '#FF8A4C', ink: '#1F1300', soft: '#1F1300' }, bigSize: 42, Picture: PlanTilePicture, useFacts: usePlanFacts },
  { id: 'money', name: 'Money', href: '/money', look: { bg: '#174F36', ink: '#FFFFFF', soft: '#A8E6C5' }, bigSize: 66, Picture: MoneyTilePicture, useFacts: useMoneyFacts },
];
