// Keeps the Home Screen widgets in step with DayBook: first takes in what was tapped there, then hands
// each widget what it should show from now on. Two things keep that light on the battery: a widget is only
// worked out again when what it's made from has changed, and only redrawn when it would look different.
import * as Application from 'expo-application';
import Storage from 'expo-sqlite/kv-store';
import { type Widget, addUserInteractionListener, widgetsDirectory } from 'expo-widgets';

import type { Budget } from '../budget/budget';
import { NO_BUDGET, moneyFacts, summaryOf } from '../budget/summary';
import { type MoneyData, moneyData } from '../budget/widgetData';
import { pushPlan } from '../data/calendarSync';
import type { Store } from '../data/store';
import { addContext, budgetLists, sortDraft } from '../home/context';
import { getDraft, storeDraft } from '../home/draft';
import { toISODate } from '../lib/dates';
import AddAnythingWidget from './AddAnythingWidget';
import BillsWidget from './BillsWidget';
import { bills, envelopes, savings, spendingCalendar } from './budget';
import { collectDone, collectSave, collectTaps, collectTicks, nothingTapped } from './collect';
import CountdownWidget from './CountdownWidget';
import { type Entry, type Usual, type UsualTap, addProps, money, nextDays, planIcon, priorities, usualExpenses } from './data';
import EnvelopesWidget from './EnvelopesWidget';
import GoalRingWidget from './GoalRingWidget';
import LeftToSpendWidget from './LeftToSpendWidget';
import MoneyWidget from './MoneyWidget';
import MonthWidget from './MonthWidget';
import NextDaysWidget from './NextDaysWidget';
import NextUpWidget from './NextUpWidget';
import { countdown, dayCache, monthView, nextUpEntries, rightNow, weekGoals } from './planner';
import PlanWidget from './PlanWidget';
import PrioritiesWidget from './PrioritiesWidget';
import RightNowWidget from './RightNowWidget';
import SavingsWidget from './SavingsWidget';
import { type Moment, fingerprint, stillGood } from './shown';
import SpendingCalendarWidget from './SpendingCalendarWidget';
import WeekGoalsWidget from './WeekGoalsWidget';

/** False when the app was signed without the storage DayBook shares with its widgets: they'd stay empty. */
export const widgetsConnected = () => !!widgetsDirectory;

/** A button tapped in a widget while DayBook is still running. */
export function onWidgetTap(listener: () => void): () => void {
  const sub = addUserInteractionListener(listener);
  return () => sub.remove();
}

/** What each widget was last given, kept between launches. */
interface Shown {
  /** The build and the shared folder it went to: a new one of either starts over. */
  from: string;
  widgets: Record<string, Moment[]>;
  /** The choices each editable widget offers. */
  choices: Record<string, string>;
}
const KEY = 'widgets-shown';
let shown: Shown | null = null;
let changed = false;

function getShown(): Shown {
  if (shown) return shown;
  const from = `${Application.nativeBuildVersion}:${widgetsDirectory}`;
  try {
    const saved = JSON.parse(Storage.getItemSync(KEY) ?? 'null') as Shown | null;
    if (saved?.from === from) return (shown = saved);
  } catch (e) {
    console.warn('Could not read what the widgets show', e);
  }
  return (shown = { from, widgets: {}, choices: {} });
}

function storeShown(): void {
  if (!changed) return;
  changed = false;
  try {
    Storage.setItemSync(KEY, JSON.stringify(shown));
  } catch (e) {
    console.warn('Could not store what the widgets show', e);
  }
}

function forget(name: string): void {
  delete getShown().widgets[name];
  changed = true;
}

function show<P extends object, C extends object | undefined>(name: string, widget: Widget<P, C>, entries: Entry<P>[], now: Date): void {
  const next = entries.map((e): Moment => [e.date.getTime(), fingerprint(e.props)]);
  if (stillGood(getShown().widgets[name], next, now.getTime())) return;
  widget.updateTimeline(entries);
  getShown().widgets[name] = next;
  changed = true;
}

/** What an editable widget can be set to. Setting them redraws it, so only when they've changed. */
function offer<P extends object, C extends object | undefined>(name: string, widget: Widget<P, C>, param: keyof C & string, automatic: string, names: string[]): void {
  const options = [{ name: automatic, value: 'Automatic' }, ...names.map((n) => ({ name: n, value: n }))];
  const key = fingerprint(options);
  if (getShown().choices[name] === key) return;
  widget.setConfigurationParameterEnum(param, options);
  getShown().choices[name] = key;
  changed = true;
}

/** One widget failing must not stop the others, and a pause after each lets taps and scrolling through. */
async function attempt(what: string, job: () => void): Promise<boolean> {
  let ok = true;
  try {
    job();
  } catch (e) {
    ok = false;
    console.warn(`${what} widget not updated`, e);
  }
  await new Promise((done) => setTimeout(done, 0));
  return ok;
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
  const [[add], [tasks], parts, goals] = await Promise.all([AddAnythingWidget.getTimeline(), PrioritiesWidget.getTimeline(), RightNowWidget.getTimeline(), WeekGoalsWidget.getTimeline()]);
  // The shared storage is empty: whatever we remember giving them is gone.
  if (!add) shown = { ...getShown(), widgets: {}, choices: {} };
  if (tasks?.props.done.length) {
    collectDone(tasks.props.done, store, now);
    forget('Priorities');
  }
  // A tap stays with the moment it was made in, which may have passed.
  const ticks = [...parts.flatMap((e) => e.props.taps ?? []), ...goals.flatMap((e) => e.props.taps ?? [])];
  if (ticks.length) {
    collectTicks(ticks, store);
    forget('RightNow');
    forget('WeekGoals');
  }
  if (nothingTapped(add?.props)) return [];
  forget('AddAnything');
  const waiting = collectTaps(add.props.taps, budget);
  const planIds = add.props.saveAt > 0 ? collectSave(add.props.saveAt, store, budget) : [];
  storeDraft();
  for (const id of planIds) pushPlan(store, id).catch((e) => console.warn('Could not update the iPhone calendar', e));
  return waiting;
}

/** What the widgets were last worked out from. The same again means there's nothing to do. */
const made: { draft: unknown[]; plans: unknown[]; money: unknown[] } = { draft: [], plans: [], money: [] };
/** What the budget has to say on the line above the clock: "$437 left". */
let left = '';
const same = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((x, i) => x === b[i]);

async function sync(store: Store, budget: Budget | null): Promise<void> {
  if (!widgetsConnected()) return;
  const now = new Date();
  const today = toISODate(now);
  const taps = await collect(store, budget, now);
  const s = store.getState();
  // Listing expenses can itself add bills that came due, so it goes before the version is read.
  if (budget) await attempt('Budget', () => void budgetLists(budget));
  const version = budget?.version() ?? -1;
  let ok = true;
  const update = async (what: string, job: () => void) => {
    ok = (await attempt(what, job)) && ok;
  };

  const draft = [getDraft(), s.settings.planCategories, version, today];
  if (taps.length || !getShown().widgets.AddAnything || !same(made.draft, draft)) {
    // First, so a tap that was just taken in can't be taken in twice.
    await update('Add anything', () => {
      const items = sortDraft(getDraft(), addContext(budget, s.settings.planCategories, today));
      show('AddAnything', AddAnythingWidget, [{ date: now, props: { ...addProps(items, currentUsuals(budget, now)), taps } }], now);
    });
    made.draft = ok ? draft : [];
  }

  const budgetChanged = !same(made.money, [version, today]);
  const plansChanged = !same(made.plans, [s, today]);
  if (budgetChanged) {
    ok = true;
    const read: { data: MoneyData | null } = { data: null };
    if (budget) await update('Budget', () => void (read.data = moneyData(budgetLists(budget).expenses)));
    // A budget that couldn't be read keeps the numbers it had.
    if (ok) {
      const { data } = read;
      const summary = data ? summaryOf(data.month) : { ...NO_BUDGET, needs: 'Set up' };
      left = data ? moneyFacts(summary).short : '';
      await update('Money', () => {
        const entries = money(summary, now);
        show('Money', MoneyWidget, entries, now);
        show('LeftToSpend', LeftToSpendWidget, entries, now);
      });
      await update('Envelopes', () => {
        const entries = envelopes(data, now);
        offer('Envelopes', EnvelopesWidget, 'category', 'Most used', entries[0].props.items.map((i) => i.name));
        show('Envelopes', EnvelopesWidget, entries, now);
      });
      await update('Bills', () => show('Bills', BillsWidget, bills(data, now), now));
      await update('Spending calendar', () => show('SpendingCalendar', SpendingCalendarWidget, spendingCalendar(data, now), now));
      await update('Savings', () => {
        const entries = savings(data, now);
        offer('Savings', SavingsWidget, 'fund', 'Nearest to done', entries[0].props.funds.map((f) => f.name));
        show('Savings', SavingsWidget, entries, now);
      });
    }
    made.money = ok ? [version, today] : [];
  }
  if (budgetChanged || plansChanged) {
    ok = true;
    const days = dayCache(s, today);
    await update('Next up', () => show('NextUp', NextUpWidget, nextUpEntries(s, now, left, days), now));
    if (plansChanged) {
      await update('Priorities', () => show('Priorities', PrioritiesWidget, [{ date: now, props: priorities(s, now) }], now));
      await update('Right now', () => show('RightNow', RightNowWidget, rightNow(s, now, days), now));
      await update('Week goals', () => {
        const entries = weekGoals(s, now, days);
        show('WeekGoals', WeekGoalsWidget, entries, now);
        show('GoalRing', GoalRingWidget, entries, now);
      });
      await update('Next 7 days', () => show('NextDays', NextDaysWidget, nextDays(s, now, days), now));
      await update('Month', () => show('Month', MonthWidget, monthView(s, now, days), now));
      await update('Countdown', () => {
        const entries = countdown(s, now, days);
        offer('Countdown', CountdownWidget, 'plan', 'Next plan', entries[0].props.items.map((i) => i.name));
        show('Countdown', CountdownWidget, entries, now);
      });
      await update('Plan', () => show('Plan', PlanWidget, planIcon(s, now, days), now));
    }
    made.plans = ok ? [s, today] : [];
  }
  storeShown();
}

let queue: Promise<void> = Promise.resolve();

/** Calls run one after another, so a tap is never taken in twice. */
export function syncWidgets(store: Store, budget: Budget | null): Promise<void> {
  queue = queue.catch(() => {}).then(() => sync(store, budget));
  return queue;
}
