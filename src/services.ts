// What runs alongside the screens: reminders, widgets and the unsaved draft follow every change a moment later.
import { AppState } from 'react-native';

import type { BudgetState } from './budget/BudgetContext';
import { runDailyCheck, scheduleReminders } from './budget/reminders';
import { refreshDay } from './data/boot';
import { syncFromPhone } from './data/calendarSync';
import type { Store } from './data/store';
import { onDraft, storeDraft } from './home/draft';
import { toISODate } from './lib/dates';
import { syncPlanReminders } from './notify/plans';
import { onWidgetTap, syncWidgets } from './widgets/sync';

/** Waits for a pause in the changes, and never for so long that a tap would feel it. */
const SETTLE_MS = 700;

const warn = (what: string) => (e: unknown) => console.warn(what, e);

/** Starts everything and returns how to stop it. Nothing here may hold up the first screen. */
export function startServices(store: Store, state: BudgetState): () => void {
  const budget = state.ok ? state.budget : null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const follow = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    const now = new Date();
    storeDraft();
    syncWidgets(store, budget).catch(warn('Widgets not updated'));
    syncPlanReminders(store.getState(), now).catch(warn('Plan reminders not set'));
    if (budget) scheduleReminders().catch(warn('Budget reminders not set'));
  };
  const soon = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(follow, SETTLE_MS);
  };
  /** On launch and on coming back: the calendar may have changed, and a new day may have begun. */
  const wake = () => {
    syncFromPhone(store, new Date()).catch(warn('Calendar sync failed'));
    if (budget) runDailyCheck().catch(warn('Reminder check failed'));
    soon();
  };

  wake();
  let day = toISODate(new Date());
  const stops = [
    store.subscribe(soon),
    onDraft(soon),
    onWidgetTap(soon),
    ...(budget ? [budget.subscribe(soon)] : []),
  ];
  let away = false;
  const app = AppState.addEventListener('change', (s) => {
    if (s === 'background') away = true;
    if (s === 'active') {
      refreshDay(store, new Date());
      // Closing Control Center or a notification isn't coming back: reading a year of events again would be a waste.
      if (away) wake();
      else soon();
      away = false;
    } else if (timer) {
      // On the way out: finish now, or iOS may put DayBook to sleep first.
      follow();
    }
  });
  // Roll the day over at midnight even if the app stays open.
  const midnight = setInterval(() => {
    const today = toISODate(new Date());
    if (today === day) return;
    day = today;
    refreshDay(store, new Date());
    soon();
  }, 60_000);

  return () => {
    if (timer) clearTimeout(timer);
    stops.forEach((stop) => stop());
    app.remove();
    clearInterval(midnight);
  };
}
