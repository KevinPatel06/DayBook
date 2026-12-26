// The real update code against a pretend iPhone that counts what it's asked to redraw.
import { emptyState } from '../domain/template';
import type { Store } from '../data/store';
import type { AppState } from '../domain/types';
import { openDays } from '../domain/lifecycle';
import { routineState } from '../test/fixtures';

/** What iOS keeps between launches, by widget. */
const mockPhone = { timelines: {} as Record<string, { date: Date; props: any }[]>, redrawn: [] as string[], choices: [] as string[], kv: new Map<string, string>() };
jest.mock('expo-widgets', () => ({
  widgetsDirectory: '/shared/',
  addUserInteractionListener: () => ({ remove() {} }),
  createWidget: (name: string) => ({
    updateTimeline(entries: any[]) {
      mockPhone.redrawn.push(name);
      mockPhone.timelines[name] = entries;
    },
    getTimeline: async () => mockPhone.timelines[name] ?? [],
    setConfigurationParameterEnum: () => void mockPhone.choices.push(name),
  }),
}));
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: (k: string) => mockPhone.kv.get(k) ?? null, setItemSync: (k: string, v: string) => void mockPhone.kv.set(k, v) } }));
jest.mock('expo-application', () => ({ nativeBuildVersion: '4' }));
jest.mock('../data/calendarSync', () => ({ pushPlan: async () => {} }));

const ALL = 16;
// Every launch here loads the app's code afresh, and the first time takes a while.
jest.setTimeout(30_000);

function storeOf(state: AppState): Store {
  let s = state;
  return { getState: () => s, update: (fn: (x: AppState) => AppState) => void (s = fn(s)), subscribe: () => () => {} } as unknown as Store;
}
/** A cold start: nothing in memory, only what the phone kept. */
function launch() {
  jest.resetModules();
  return jest.requireActual<typeof import('./sync')>('./sync').syncWidgets;
}
async function redraws(job: () => Promise<void>): Promise<string[]> {
  mockPhone.redrawn = [];
  await job();
  return [...new Set(mockPhone.redrawn)].sort();
}

function state(): AppState {
  const s = routineState();
  s.template.days[2].items = [{ id: 'gym', block: 'evening', title: 'Gym', goal: 'gym' }];
  s.goalTargets = { gym: 3, trading: 0, cardio: 0 };
  s.plans = { p: { id: 'p', title: 'Dinner', date: '2026-11-07', when: { kind: 'at', time: 1170 }, kind: 'dinner', note: '', addToCalendar: false, createdAt: 'x' } };
  return openDays(s, '2026-11-04');
}

beforeEach(() => {
  Object.assign(mockPhone, { timelines: {}, redrawn: [], choices: [], kv: new Map() });
  jest.useFakeTimers({ now: new Date(2026, 10, 4, 18, 5), doNotFake: ['setTimeout', 'setImmediate', 'nextTick', 'queueMicrotask'] });
});
afterEach(() => jest.useRealTimers());

test('the first launch fills every widget, and opening DayBook again redraws none', async () => {
  const store = storeOf(state());
  expect(await redraws(() => launch()(store, null))).toHaveLength(ALL);
  mockPhone.choices = [];
  for (const [hour, minute] of [[18, 40], [19, 5], [20, 30], [22, 15], [23, 59]]) {
    jest.setSystemTime(new Date(2026, 10, 4, hour, minute));
    expect(await redraws(() => launch()(store, null))).toEqual([]);
  }
  expect(mockPhone.choices).toEqual([]);
});

test('a change redraws only what shows it', async () => {
  const store = storeOf(state());
  const sync = launch();
  await sync(store, null);
  store.update((s) => ({ ...s, tasks: { t: { id: 't', title: 'Call', urgency: 'now', tag: 'life', inProgress: false, note: '', createdAt: 'x' } } }));
  expect(await redraws(() => sync(store, null))).toEqual(['Priorities']);
  // Something no widget shows.
  store.update((s) => ({ ...s, settings: { ...s.settings, charcoalInDark: !s.settings.charcoalInDark } }));
  expect(await redraws(() => sync(store, null))).toEqual([]);
});

test('a tick in Week goals counts once, and the widgets that show it catch up', async () => {
  const store = storeOf(state());
  await launch()(store, null);
  const at = new Date(2026, 10, 4, 18, 30).getTime();
  const [entry] = mockPhone.timelines.WeekGoals;
  entry.props = { ...entry.props, taps: [{ ...entry.props.goals[0].open[0], on: true, at, goal: 'gym' }] };
  jest.setSystemTime(new Date(2026, 10, 4, 22, 0));
  expect(await redraws(() => launch()(store, null))).toEqual(expect.arrayContaining(['GoalRing', 'RightNow', 'WeekGoals']));
  expect(store.getState().days['2026-11-04'].ticks.gym).toBe(new Date(at).toISOString());
  expect(mockPhone.timelines.WeekGoals[0].props).toMatchObject({ taps: [], goals: [{ count: 1 }] });
  const before = store.getState();
  expect(await redraws(() => launch()(store, null))).toEqual([]);
  expect(store.getState()).toBe(before);
});

test('a tick made hours ago, in a moment that has passed, still counts', async () => {
  const store = storeOf(state());
  await launch()(store, null);
  const evening = mockPhone.timelines.RightNow[0];
  expect(evening.props.items).toEqual([{ key: 'gym', title: 'Gym', done: false }]);
  evening.props = { ...evening.props, taps: [{ key: 'gym', date: evening.props.date, on: true, at: new Date(2026, 10, 4, 20, 0).getTime() }] };
  jest.setSystemTime(new Date(2026, 10, 5, 8, 0));
  await launch()(store, null);
  expect(store.getState().days['2026-11-04'].ticks.gym).toBeDefined();
});

test('new storage or a new build starts over', async () => {
  const store = storeOf(emptyState());
  await launch()(store, null);
  mockPhone.timelines = {};
  expect(await redraws(() => launch()(store, null))).toHaveLength(ALL);
});
