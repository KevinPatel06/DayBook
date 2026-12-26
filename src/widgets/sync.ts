// Keeps the Home Screen widgets in step with DayBook: first takes in what was tapped there, then hands
// each widget what it should show from now on. Only widgets whose content changed are redrawn.
import { type Widget, addUserInteractionListener, widgetsDirectory } from 'expo-widgets';

import type { Budget } from '../budget/budget';
import { NO_BUDGET, budgetSummary } from '../budget/summary';
import { pushPlan } from '../data/calendarSync';
import type { Store } from '../data/store';
import { addContext, budgetLists, sortDraft } from '../home/context';
import { getDraft, storeDraft } from '../home/draft';
import { toISODate } from '../lib/dates';
import AddAnythingWidget from './AddAnythingWidget';
import { collectDone, collectSave, collectTaps, nothingTapped } from './collect';
import { type Entry, type Usual, type UsualTap, addProps, money, nextDays, nextUpEntries, planIcon, priorities, usualExpenses } from './data';
import LeftToSpendWidget from './LeftToSpendWidget';
import MoneyWidget from './MoneyWidget';
import NextDaysWidget from './NextDaysWidget';
import NextUpWidget from './NextUpWidget';
import PlanWidget from './PlanWidget';
import PrioritiesWidget from './PrioritiesWidget';

/** False when the app was signed without the storage DayBook shares with its widgets: they'd stay empty. */
export const widgetsConnected = () => !!widgetsDirectory;

/** A button tapped in a widget while DayBook is still running. */
export function onWidgetTap(listener: () => void): () => void {
  const sub = addUserInteractionListener(listener);
  return () => sub.remove();
}

const shown = new Map<string, string>();

function show<P extends object>(name: string, widget: Widget<P>, entries: Entry<P>[]): void {
  // The first entry always starts now; that alone is no reason to redraw.
  const key = JSON.stringify(entries.map((e, i) => [i === 0 ? 0 : e.date.getTime(), e.props]));
  if (shown.get(name) === key) return;
  widget.updateTimeline(entries);
  shown.set(name, key);
}

/** One widget failing must not stop the others, and a pause after each lets taps and scrolling through. */
async function attempt(what: string, job: () => void): Promise<void> {
  try {
    job();
  } catch (e) {
    console.warn(`${what} widget not updated`, e);
  }
  await new Promise((done) => setTimeout(done, 0));
}

let usuals: { key: string; list: Usual[] } = { key: '', list: [] };

/** Worked out again only after the budget changed or on a new day. */
function currentUsuals(budget: Budget | null, now: Date): Usual[] {
  if (!budget) return [];
  const today = toISODate(now);
  const key = `${budget.version()}:${today}`;
  if (usuals.key !== key) usuals = { key, list: usualExpenses(budgetLists(budget).expenses, today) };
  return usuals.list;
}

/** Takes in the taps and clears them. Returns the ones that have to wait longer. */
async function collect(store: Store, budget: Budget | null, now: Date): Promise<UsualTap[]> {
  const [[add], [tasks]] = await Promise.all([AddAnythingWidget.getTimeline(), PrioritiesWidget.getTimeline()]);
  if (tasks?.props.done.length) {
    collectDone(tasks.props.done, store, now);
    shown.delete('priorities');
  }
  if (nothingTapped(add?.props)) return [];
  shown.delete('add');
  const waiting = collectTaps(add.props.taps, budget);
  const planIds = add.props.saveAt > 0 ? collectSave(add.props.saveAt, store, budget) : [];
  storeDraft();
  for (const id of planIds) pushPlan(store, id).catch((e) => console.warn('Could not update the iPhone calendar', e));
  return waiting;
}

async function sync(store: Store, budget: Budget | null): Promise<void> {
  if (!widgetsConnected()) return;
  const now = new Date();
  const taps = await collect(store, budget, now);
  const s = store.getState();
  // First, so a tap that was just taken in can't be taken in twice.
  await attempt('Add anything', () => {
    const items = sortDraft(getDraft(), addContext(budget, s.settings.planCategories, toISODate(now)));
    show('add', AddAnythingWidget, [{ date: now, props: { ...addProps(items, currentUsuals(budget, now)), taps } }]);
  });
  await attempt('Priorities', () => show('priorities', PrioritiesWidget, [{ date: now, props: priorities(s, now) }]));
  await attempt('Next 7 days', () => show('days', NextDaysWidget, nextDays(s, now)));
  await attempt('Next up', () => show('next', NextUpWidget, nextUpEntries(s, now)));
  await attempt('Plan', () => show('plan', PlanWidget, planIcon(s, now)));
  await attempt('Money', () => {
    const entries = money(budget ? budgetSummary() : NO_BUDGET, now);
    show('money', MoneyWidget, entries);
    show('left', LeftToSpendWidget, entries);
  });
}

let queue: Promise<void> = Promise.resolve();

/** Calls run one after another, so a tap is never taken in twice. */
export function syncWidgets(store: Store, budget: Budget | null): Promise<void> {
  queue = queue.catch(() => {}).then(() => sync(store, budget));
  return queue;
}
