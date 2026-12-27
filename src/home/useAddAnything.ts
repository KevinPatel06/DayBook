// The Add anything box's brain, shared by Home and the Add sheet.
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import { useBudget, useBudgetVersion } from '../budget/BudgetContext';
import { pushPlan } from '../data/calendarSync';
import { useSettings, useStore } from '../data/StoreContext';
import { plural } from '../lib/format';
import { useToday } from '../ui/useNow';
import { addContext, sortDraft } from './context';
import { getDraft, keepLeft, onDraft, setDraft } from './draft';
import type { AddKind } from './parse';
import { saveItems } from './save';

/** How long "Saved 2 things" stays. */
const SAVED_MS = 4000;

export function useAddAnything() {
  const store = useStore();
  const { planCategories } = useSettings();
  const state = useBudget();
  const budget = state.ok ? state.budget : null;
  const version = useBudgetVersion();
  const today = useToday();
  const draft = useSyncExternalStore(onDraft, getDraft);
  const [savedLine, setSavedLine] = useState<string | null>(null);
  const typing = draft.text.trim() !== '';

  useEffect(() => {
    if (!savedLine) return;
    const wait = setTimeout(() => setSavedLine(null), SAVED_MS);
    return () => clearTimeout(wait);
  }, [savedLine]);

  // Read once when typing starts, not for every letter.
  const context = useMemo(
    () => addContext(typing ? budget : null, planCategories, today),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- version says when the lists may differ
    [budget, version, planCategories, today, typing],
  );
  const items = useMemo(() => (typing ? sortDraft(draft, context) : []), [draft, context, typing]);

  const setText = useCallback((text: string) => {
    setDraft({ ...getDraft(), text });
    setSavedLine(null);
  }, []);
  const setKind = (index: number, kind: AddKind) => setDraft({ ...draft, picks: { ...draft.picks, [items[index].raw]: kind } });

  /** Saves what's ready and leaves the rest in the box. True when nothing is left. */
  function save(): boolean {
    const done = saveItems(items, store, budget, new Date());
    for (const id of done.planIds) pushPlan(store, id).catch((e) => console.warn('Could not update the iPhone calendar', e));
    setDraft(keepLeft(draft, done.left));
    setSavedLine(done.saved ? `Saved ${plural(done.saved, 'thing')}` : null);
    return done.left.length === 0;
  }

  return { text: draft.text, items, ready: items.filter((i) => !i.problem).length, savedLine, setText, setKind, save };
}
