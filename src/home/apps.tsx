// The apps on DayBook's home. To add one: build its screens under src/app/, then add an entry here.
import type { Href } from 'expo-router';
import { type ReactNode, useMemo } from 'react';

import { useBudget, useBudgetVersion } from '../budget/BudgetContext';
import { budgetSummary } from '../budget/summary';
import { useAppState } from '../data/StoreContext';
import { dayCards } from '../domain/week';
import { addDays, toISODate } from '../lib/dates';
import { useTheme } from '../ui/ThemeContext';
import { useNow } from '../ui/useNow';
import { type DayCell, MoneyPicture, PlanPicture } from './pictures';

export interface HomeApp {
  id: string;
  name: string;
  href: Href;
  /** The cropped picture in the tile's corner, 200 × 150 at any width. */
  Picture: (props: { width: number }) => ReactNode;
  /** A word or two when the app needs the owner ("Payday"), or null. Always the same hook, so it may use hooks. */
  useNeeds: () => string | null;
}

function PlanTilePicture({ width }: { width: number }) {
  const t = useTheme();
  const s = useAppState();
  const today = toISODate(useNow());
  const cells = useMemo<DayCell[]>(
    () =>
      Array.from({ length: 20 }, (_, i) => {
        // Today sits in the second row, fourth across, where the crop always shows it.
        const date = addDays(today, (Math.floor(i / 5) - 1) * 7 + (i % 5) - 3);
        const kind = dayCards(s, date, today).find((c) => c.source !== 'routine')?.kind;
        return { key: date, day: Number(date.slice(8)), isToday: date === today, ...(kind ? { kind } : {}) };
      }),
    [s, today],
  );
  return <PlanPicture cells={cells} width={width} t={t} />;
}

function useBudgetSummary() {
  const state = useBudget();
  const version = useBudgetVersion();
  const today = toISODate(useNow());
  return useMemo(() => {
    if (!state.ok) return { left: 0, needs: null };
    try {
      return budgetSummary();
    } catch (e) {
      console.warn('Budget summary failed', e);
      return { left: 0, needs: null };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- version and today say when the numbers may differ
  }, [state, version, today]);
}

function MoneyTilePicture({ width }: { width: number }) {
  return <MoneyPicture left={useBudgetSummary().left} width={width} t={useTheme()} />;
}

export const APPS: HomeApp[] = [
  { id: 'plan', name: 'Plan', href: '/planner', Picture: PlanTilePicture, useNeeds: () => null },
  { id: 'money', name: 'Money', href: '/money', Picture: MoneyTilePicture, useNeeds: () => useBudgetSummary().needs },
];
